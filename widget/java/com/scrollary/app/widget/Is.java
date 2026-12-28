package com.scrollary.app.widget;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.os.PersistableBundle;

import java.util.concurrent.Callable;

/** 15 dakikada bir yenileme (Android'in izin verdiği en sık aralık) ve açılan pencerenin kapanması. */
public class Is extends JobService {
    private static final int YENILE = 71001, KAPAT = 72000;

    static void kur(Context c) {
        JobScheduler s = (JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        for (JobInfo j : s.getAllPendingJobs()) if (j.getId() == YENILE) return;
        s.schedule(new JobInfo.Builder(YENILE, new ComponentName(c, Is.class)).setPeriodic(15 * 60000L).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).build());
    }
    static void durdur(Context c) { ((JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE)).cancel(YENILE); }
    static void kapanis(Context c, int id, long ms) {
        PersistableBundle b = new PersistableBundle();
        b.putInt("id", id);
        ((JobScheduler) c.getSystemService(Context.JOB_SCHEDULER_SERVICE)).schedule(new JobInfo.Builder(KAPAT + id % 900, new ComponentName(c, Is.class)).setMinimumLatency(ms + 500).setOverrideDeadline(ms + 4000).setExtras(b).build());
    }

    @Override public boolean onStartJob(final JobParameters p) {
        final Context a = getApplicationContext();
        if (p.getJobId() != YENILE) {
            int id = p.getExtras().getInt("id");
            if (Ayar.pencere(a, id).isEmpty()) { Ayar.kapat(a, id); Cizim.ciz(a, AppWidgetManager.getInstance(a), id); }
            return false;
        }
        if (PanelWidget.kimlikler(a).length == 0) { durdur(a); return false; }
        if (Ayar.gece(a)) return false;   // gece yenilenmez
        Veri.yap((Callable<Object>) () -> { try { PanelWidget.yenile(a, false, 25000); } finally { jobFinished(p, false); } return null; });
        return true;
    }
    @Override public boolean onStopJob(JobParameters p) { return false; }
}
