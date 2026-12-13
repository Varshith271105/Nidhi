package com.mymoney.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.AtomicFile;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Rings the reminders planned by assets/remind.js. One alarm is set for the next one; when it fires,
 * the due notifications are shown and the following alarm is set. Also runs after a phone restart.
 */
public class ReminderReceiver extends BroadcastReceiver {
    private static final String RING = "com.mymoney.app.RING";
    private static final String CHANNEL = "reminders";
    private static final long CATCH_UP = 12 * 60 * 60 * 1000L; // show reminders missed while the phone was off
    private static final long SLACK = 60 * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        ring(context);
        schedule(context);
    }

    static synchronized void save(Context context, String json) {
        AtomicFile target = file(context);
        FileOutputStream out = null;
        try {
            out = target.startWrite();
            out.write(json.getBytes(StandardCharsets.UTF_8));
            target.finishWrite(out);
        } catch (IOException e) {
            if (out != null) target.failWrite(out);
            return;
        }
        schedule(context);
    }

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "reminders.json"));
    }

    private static JSONArray read(Context context) {
        try {
            return new JSONArray(new String(file(context).readFully(), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return new JSONArray();
        }
    }

    private static SharedPreferences state(Context context) {
        return context.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    private static synchronized void schedule(Context context) {
        long after = Math.max(System.currentTimeMillis(), state(context).getLong("rang", 0));
        long next = Long.MAX_VALUE;
        JSONArray list = read(context);
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            long at = item == null ? 0 : item.optLong("at");
            if (at > after && at < next) next = at;
        }
        AlarmManager alarms = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        PendingIntent ring = PendingIntent.getBroadcast(context, 0,
                new Intent(context, ReminderReceiver.class).setAction(RING),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        alarms.cancel(ring);
        // Inexact on purpose: no "exact alarm" permission is needed, and a few minutes' drift is fine.
        if (next != Long.MAX_VALUE) alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next, ring);
    }

    private static synchronized void ring(Context context) {
        long now = System.currentTimeMillis();
        long since = Math.max(state(context).getLong("rang", 0), now - CATCH_UP);
        NotificationManager manager = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        manager.createNotificationChannel(new NotificationChannel(CHANNEL, "Reminders", NotificationManager.IMPORTANCE_DEFAULT));
        PendingIntent open = PendingIntent.getActivity(context, 0,
                new Intent(context, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_NEW_TASK),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        long latest = since;
        JSONArray list = read(context);
        for (int i = 0; i < list.length(); i++) {
            JSONObject item = list.optJSONObject(i);
            if (item == null) continue;
            long at = item.optLong("at");
            if (at <= since || at > now + SLACK) continue;
            Notification notification = new Notification.Builder(context, CHANNEL)
                    .setSmallIcon(R.drawable.ic_notify)
                    .setContentTitle(item.optString("title"))
                    .setContentText(item.optString("text"))
                    .setStyle(new Notification.BigTextStyle().bigText(item.optString("text")))
                    .setContentIntent(open)
                    .setVisibility(Notification.VISIBILITY_PRIVATE)
                    .setAutoCancel(true)
                    .build();
            manager.notify(item.optString("id").hashCode(), notification);
            latest = Math.max(latest, at);
        }
        state(context).edit().putLong("rang", latest).apply();
    }
}
