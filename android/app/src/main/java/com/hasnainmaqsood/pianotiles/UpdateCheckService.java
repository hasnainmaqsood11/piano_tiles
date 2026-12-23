package com.hasnainmaqsood.pianotiles;

import android.app.job.JobParameters;
import android.app.job.JobService;
import org.json.JSONObject;

/** Looks for a new version while the app is closed, and says so in a notification. */
public class UpdateCheckService extends JobService {

    @Override
    public boolean onStartJob(JobParameters params) {
        new Thread(() -> {
            JSONObject latest = Updates.newer(getApplicationContext(), true);
            if (latest != null) Updates.notifyOnce(getApplicationContext(), latest);
            jobFinished(params, false);
        }).start();
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return false;
    }
}
