package com.hasnainmaqsood.pianotiles;

import android.Manifest;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Logger;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/** Lets the web side ask for updates, download one and hand it to Android to install. */
@CapacitorPlugin(name = "Updater", permissions = @Permission(strings = { Manifest.permission.POST_NOTIFICATIONS }, alias = "notifications"))
public class UpdatePlugin extends Plugin {

    private static UpdatePlugin active;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        active = this;
        // If this throws, Capacitor drops the whole plugin, and with it the update screen.
        // Losing only the background check is far better.
        try {
            Updates.schedule(getContext());
            Updates.clearNotification(getContext());
        } catch (RuntimeException e) {
            Logger.error("Background update check is unavailable", e);
        }
    }

    @Override
    protected void handleOnDestroy() {
        if (active == this) active = null;
        worker.shutdownNow();
    }

    /** { update } when a newer version exists, { error } when the check could not reach the server. */
    @PluginMethod
    public void check(PluginCall call) {
        boolean network = call.getBoolean("network", true);
        worker.execute(() -> {
            JSObject result = new JSObject();
            JSONObject latest = Updates.newer(getContext(), network);
            if (latest != null) result.put("update", latest);
            if (network && Updates.lastError != null) result.put("error", Updates.lastError);
            call.resolve(result);
        });
    }

    @PluginMethod
    public void canInstall(PluginCall call) {
        JSObject result = new JSObject();
        result.put("allowed", Build.VERSION.SDK_INT < 26 || getContext().getPackageManager().canRequestPackageInstalls());
        call.resolve(result);
    }

    @PluginMethod
    public void openInstallSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 26) {
            getActivity().startActivity(
                new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()))
            );
        }
        call.resolve();
    }

    @PluginMethod
    public void askNotifications(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 33) requestPermissionForAlias("notifications", call, "notificationsAnswered");
        else call.resolve();
    }

    @PermissionCallback
    private void notificationsAnswered(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void install(PluginCall call) {
        worker.execute(() -> {
            try {
                JSONObject latest = Updates.newer(getContext(), false);
                if (latest == null) throw new IOException("Already up to date");
                File apk = download(latest);
                commit(apk);
                call.resolve();
            } catch (IOException | JSONException | NoSuchAlgorithmException | RuntimeException e) {
                call.reject(e.getMessage() == null ? "Update failed" : e.getMessage());
            }
        });
    }

    static void installFailed(boolean cancelled, String message) {
        if (active == null) return;
        JSObject data = new JSObject();
        data.put("cancelled", cancelled);
        data.put("message", message == null ? "" : message);
        active.notifyListeners("installFailed", data);
    }

    private File download(JSONObject latest) throws IOException, JSONException, NoSuchAlgorithmException {
        File folder = new File(getContext().getCacheDir(), "updates");
        if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No room for the update");
        String expected = latest.getString("sha256");
        File apk = new File(folder, "piano-tiles-" + latest.getLong("versionCode") + ".apk");
        // A finished download survives a cancelled install, so trying again is instant.
        if (apk.isFile() && expected.equals(hash(apk))) return apk;
        File[] old = folder.listFiles();
        if (old != null) for (File f : old) f.delete();

        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        HttpURLConnection connection = Updates.open(latest.getString("apk"));
        long total = Math.max(1, latest.optLong("size", connection.getContentLength()));
        try (InputStream in = connection.getInputStream(); OutputStream out = new FileOutputStream(apk)) {
            byte[] buffer = new byte[65536];
            long done = 0;
            int shown = -1;
            int n;
            while ((n = in.read(buffer)) > 0) {
                out.write(buffer, 0, n);
                digest.update(buffer, 0, n);
                done += n;
                int percent = (int) Math.min(100, (done * 100) / total);
                if (percent != shown) {
                    shown = percent;
                    JSObject data = new JSObject();
                    data.put("percent", percent);
                    notifyListeners("progress", data);
                }
            }
        } finally {
            connection.disconnect();
        }
        if (!expected.equals(hex(digest.digest()))) {
            apk.delete();
            throw new IOException("The download was damaged");
        }
        return apk;
    }

    /** Android checks that the update carries the same signature before replacing the app. */
    private void commit(File apk) throws IOException {
        Context context = getContext();
        PackageInstaller installer = context.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(context.getPackageName());
        params.setSize(apk.length());
        // Android 12+: no confirmation when this app installed its own previous version. Otherwise Android asks once.
        if (Build.VERSION.SDK_INT >= 31) params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        int id = installer.createSession(params);
        try (PackageInstaller.Session session = installer.openSession(id)) {
            try (InputStream in = new FileInputStream(apk); OutputStream out = session.openWrite("base.apk", 0, apk.length())) {
                byte[] buffer = new byte[65536];
                int n;
                while ((n = in.read(buffer)) > 0) out.write(buffer, 0, n);
                session.fsync(out);
            }
            Intent result = new Intent(context, InstallReceiver.class).setAction(InstallReceiver.RESULT);
            int flags = PendingIntent.FLAG_UPDATE_CURRENT;
            // The installer adds the outcome to this intent, so it has to be mutable.
            if (Build.VERSION.SDK_INT >= 31) flags |= PendingIntent.FLAG_MUTABLE;
            session.commit(PendingIntent.getBroadcast(context, id, result, flags).getIntentSender());
        }
    }

    private static String hash(File file) throws IOException, NoSuchAlgorithmException {
        MessageDigest digest = MessageDigest.getInstance("SHA-256");
        try (InputStream in = new FileInputStream(file)) {
            byte[] buffer = new byte[65536];
            int n;
            while ((n = in.read(buffer)) > 0) digest.update(buffer, 0, n);
        }
        return hex(digest.digest());
    }

    private static String hex(byte[] bytes) {
        StringBuilder text = new StringBuilder();
        for (byte b : bytes) text.append(String.format("%02x", b));
        return text.toString();
    }
}
