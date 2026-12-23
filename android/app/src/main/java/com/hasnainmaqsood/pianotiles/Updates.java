package com.hasnainmaqsood.pianotiles;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import org.json.JSONException;
import org.json.JSONObject;

/** What both the open app and the background check need to know about updates. */
final class Updates {

    private static final String CHANNEL = "updates";
    private static final int NOTIFICATION = 1;
    private static final int JOB = 1;
    private static final long EVERY_SIX_HOURS = 6 * 60 * 60 * 1000L;

    /** Why the last online check failed, or null if it worked. */
    static volatile String lastError;

    private Updates() {}

    static long installedCode(Context context) {
        try {
            PackageInfo info = context.getPackageManager().getPackageInfo(context.getPackageName(), 0);
            return Build.VERSION.SDK_INT >= 28 ? info.getLongVersionCode() : info.versionCode;
        } catch (PackageManager.NameNotFoundException e) {
            return Long.MAX_VALUE;
        }
    }

    private static SharedPreferences prefs(Context context) {
        return context.getSharedPreferences("updates", Context.MODE_PRIVATE);
    }

    /**
     * The newest release if it is newer than this app, otherwise null. Offline, the
     * last answer still stands, so switching off the internet does not skip an update.
     */
    static JSONObject newer(Context context, boolean useNetwork) {
        SharedPreferences prefs = prefs(context);
        if (useNetwork) {
            try {
                String body = read(context.getString(R.string.update_feed_url));
                JSONObject latest = new JSONObject(body);
                requireValid(context, latest);
                prefs.edit().putString("latest", latest.toString()).apply();
                lastError = null;
            } catch (IOException | JSONException e) {
                // No connection, or nothing released yet: fall back to what is known.
                lastError = String.valueOf(e.getMessage());
            }
        }
        try {
            String saved = prefs.getString("latest", null);
            if (saved == null) return null;
            JSONObject latest = new JSONObject(saved);
            return latest.getLong("versionCode") > installedCode(context) ? latest : null;
        } catch (JSONException e) {
            return null;
        }
    }

    /** Updates may only ever come from this project's own releases. */
    private static void requireValid(Context context, JSONObject latest) throws JSONException {
        latest.getLong("versionCode");
        latest.getString("version");
        boolean trusted = latest.getString("apk").startsWith(context.getString(R.string.update_download_prefix));
        if (!trusted || !latest.getString("sha256").matches("[0-9a-f]{64}")) throw new JSONException("Untrusted update");
    }

    static HttpURLConnection open(String address) throws IOException {
        HttpURLConnection connection = (HttpURLConnection) new URL(address).openConnection();
        connection.setConnectTimeout(10000);
        connection.setReadTimeout(20000);
        connection.setUseCaches(false);
        if (connection.getResponseCode() != 200) {
            int code = connection.getResponseCode();
            connection.disconnect();
            throw new IOException("Server answered " + code);
        }
        return connection;
    }

    private static String read(String address) throws IOException {
        HttpURLConnection connection = open(address);
        try (InputStream in = connection.getInputStream()) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buffer = new byte[4096];
            int n;
            while ((n = in.read(buffer)) > 0) {
                out.write(buffer, 0, n);
                if (out.size() > 65536) throw new IOException("Too large");
            }
            return out.toString("UTF-8");
        } finally {
            connection.disconnect();
        }
    }

    // ---- background check ---------------------------------------------------

    static void schedule(Context context) {
        JobScheduler scheduler = (JobScheduler) context.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null || scheduler.getPendingJob(JOB) != null) return;
        scheduler.schedule(
            new JobInfo.Builder(JOB, new ComponentName(context, UpdateCheckService.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
                .setPeriodic(EVERY_SIX_HOURS)
                .setPersisted(true)
                .build()
        );
    }

    /** One notification per version, not one every six hours. */
    static void notifyOnce(Context context, JSONObject latest) {
        long code = latest.optLong("versionCode");
        if (prefs(context).getLong("notified", 0) >= code) return;
        String text = context.getString(R.string.update_notification_text, latest.optString("version"));
        if (show(context, context.getString(R.string.update_notification_title), text)) {
            prefs(context).edit().putLong("notified", code).apply();
        }
    }

    static void notifyUpdated(Context context) {
        show(context, context.getString(R.string.updated_notification_title), context.getString(R.string.updated_notification_text));
    }

    static void clearNotification(Context context) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager != null) manager.cancel(NOTIFICATION);
    }

    private static boolean show(Context context, String title, String text) {
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null || !manager.areNotificationsEnabled()) return false;
        if (
            Build.VERSION.SDK_INT >= 33 &&
            context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED
        ) return false;
        Notification.Builder builder;
        if (Build.VERSION.SDK_INT >= 26) {
            manager.createNotificationChannel(
                new NotificationChannel(CHANNEL, context.getString(R.string.update_channel), NotificationManager.IMPORTANCE_HIGH)
            );
            builder = new Notification.Builder(context, CHANNEL);
        } else {
            builder = new Notification.Builder(context);
        }
        Intent open = new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        manager.notify(
            NOTIFICATION,
            builder
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFF7A10F0)
                .setContentTitle(title)
                .setContentText(text)
                .setAutoCancel(true)
                .setContentIntent(PendingIntent.getActivity(context, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .build()
        );
        return true;
    }
}
