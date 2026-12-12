package com.sirbigsad.tickerlauncher;

import android.app.Notification;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

/**
 * Counts the notifications waiting for each app, for the NEW column.
 * Android only runs this after you allow "Notification access" for Ticker.
 * It reads how many there are, never what they say, and keeps nothing.
 */
public class NotifCounter extends NotificationListenerService {
    static volatile Map<String, Integer> counts = Collections.emptyMap();
    static volatile boolean connected = false;
    static volatile Runnable onChange;

    @Override
    public void onListenerConnected() {
        connected = true;
        recount();
    }

    @Override
    public void onListenerDisconnected() {
        connected = false;
        counts = Collections.emptyMap();
        changed();
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        recount();
    }

    @Override
    public void onNotificationRemoved(StatusBarNotification sbn) {
        recount();
    }

    private void recount() {
        Map<String, Integer> m = new HashMap<>();
        try {
            StatusBarNotification[] all = getActiveNotifications();
            if (all != null) {
                for (StatusBarNotification s : all) {
                    if (s.isOngoing()) continue;                      // music players, downloads, etc.
                    Notification n = s.getNotification();
                    if (n != null && (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
                    m.merge(s.getPackageName(), 1, Integer::sum);
                }
            }
        } catch (Exception e) {
            // not connected yet
        }
        counts = m;
        changed();
    }

    private static void changed() {
        Runnable r = onChange;
        if (r != null) r.run();
    }
}
