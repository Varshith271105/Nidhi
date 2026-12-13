package com.mymoney.app;

import android.app.Notification;
import android.content.Context;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.AtomicFile;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Queues notifications that look like payments, in private storage, until the app turns them into drafts.
 * Everything else is dropped here without being stored. The detailed reading happens in assets/parse.js.
 */
public class CaptureService extends NotificationListenerService {
    private static final Pattern AMOUNT = Pattern.compile("(₹|\\brs\\.?|\\binr)\\s*\\d", Pattern.CASE_INSENSITIVE);
    private static final Pattern MOVEMENT = Pattern.compile(
            "\\b(debited|credited|paid|sent|spent|received|withdrawn|withdrawal|wdl|deposited|refund|refunded|payment|txn|transaction|transferred|purchase)\\b",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern SECRET = Pattern.compile(
            "\\b(otp|one[- ]?time (password|pass ?code|pin)|(verification|security|secure|authentication|authorization|login) code|passcode|password|cvv)\\b", Pattern.CASE_INSENSITIVE);
    private static final Set<String> CHAT_APPS = new HashSet<>(Arrays.asList(
            "com.whatsapp", "com.whatsapp.w4b", "org.telegram.messenger", "org.thoughtcrime.securesms",
            "com.instagram.android", "com.facebook.orca", "com.snapchat.android", "com.discord",
            "com.Slack", "com.microsoft.teams"));
    private static final int LIMIT = 300;
    private static final Object LOCK = new Object();

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        Notification n = sbn.getNotification();
        String app = sbn.getPackageName();
        if (n == null || sbn.isOngoing() || (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
        if (app.equals(getPackageName()) || CHAT_APPS.contains(app)) return;

        Bundle extras = n.extras;
        String title = string(extras.getCharSequence(Notification.EXTRA_TITLE));
        String text = string(extras.getCharSequence(Notification.EXTRA_BIG_TEXT));
        if (text.isEmpty()) text = string(extras.getCharSequence(Notification.EXTRA_TEXT));
        String all = title + " " + text;
        if (SECRET.matcher(all).find() || !AMOUNT.matcher(all).find() || !MOVEMENT.matcher(all).find()) return;

        // Keep only as much as the app reads.
        if (title.length() > 100) title = title.substring(0, 100);
        if (text.length() > 600) text = text.substring(0, 600);

        synchronized (LOCK) {
            try {
                JSONArray queue = read(this);
                queue.put(new JSONObject().put("app", app).put("title", title).put("text", text).put("at", sbn.getPostTime()));
                while (queue.length() > LIMIT) queue.remove(0);
                write(this, queue);
            } catch (JSONException ignored) {
                // A message that cannot be encoded is skipped.
            }
        }
    }

    static String peek(Context context) {
        synchronized (LOCK) {
            return read(context).toString();
        }
    }

    /** Removes the oldest entries once the app has saved them as drafts. */
    static void remove(Context context, int count) {
        synchronized (LOCK) {
            JSONArray queue = read(context);
            for (int i = 0; i < count && queue.length() > 0; i++) queue.remove(0);
            write(context, queue);
        }
    }

    private static String string(CharSequence value) {
        return value == null ? "" : value.toString();
    }

    private static AtomicFile file(Context context) {
        return new AtomicFile(new File(context.getFilesDir(), "captured.json"));
    }

    private static JSONArray read(Context context) {
        try {
            return new JSONArray(new String(file(context).readFully(), StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return new JSONArray();
        }
    }

    private static void write(Context context, JSONArray queue) {
        AtomicFile target = file(context);
        FileOutputStream out = null;
        try {
            out = target.startWrite();
            out.write(queue.toString().getBytes(StandardCharsets.UTF_8));
            target.finishWrite(out);
        } catch (IOException e) {
            if (out != null) target.failWrite(out);
        }
    }
}
