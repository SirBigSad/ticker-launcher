package com.sirbigsad.tickerlauncher;

import android.app.Notification;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Keeps track of the notifications waiting for each app, for the NEW column and the list under each app.
 * Android only runs this after you allow notification access for Ticker.
 * Nothing is saved or sent anywhere; it only lives in memory while the phone shows the notifications.
 */
public class NotifCounter extends NotificationListenerService {
    static volatile NotifCounter instance;
    static volatile Map<String, Integer> counts = Collections.emptyMap();
    static volatile Map<String, List<StatusBarNotification>> byPkg = Collections.emptyMap();
    static volatile boolean connected = false;
    /** Screens that want to hear when notifications change (the home screen and the lock screen). */
    static final List<Runnable> listeners = new CopyOnWriteArrayList<>();

    @Override
    public void onListenerConnected() {
        instance = this;
        connected = true;
        LockScreen.arm(this);
        recount();
    }

    @Override
    public void onListenerDisconnected() {
        instance = null;
        connected = false;
        counts = Collections.emptyMap();
        byPkg = Collections.emptyMap();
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
        Map<String, List<StatusBarNotification>> lists = new HashMap<>();
        try {
            StatusBarNotification[] all = getActiveNotifications();
            if (all != null) {
                for (StatusBarNotification s : all) {
                    if (s.isOngoing()) continue;                      // music players, downloads, etc.
                    Notification n = s.getNotification();
                    if (n != null && (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
                    m.merge(s.getPackageName(), 1, Integer::sum);
                    lists.computeIfAbsent(s.getPackageName(), k -> new ArrayList<>()).add(s);
                }
            }
        } catch (Exception e) {
            // not connected yet
        }
        for (List<StatusBarNotification> l : lists.values()) {
            l.sort((a, b) -> Long.compare(b.getPostTime(), a.getPostTime()));
        }
        counts = m;
        byPkg = lists;
        changed();
    }

    private static void changed() {
        for (Runnable r : listeners) r.run();
    }

    static List<StatusBarNotification> list(String pkg) {
        List<StatusBarNotification> l = byPkg.get(pkg);
        return l == null ? Collections.emptyList() : l;
    }

    static StatusBarNotification find(String key) {
        for (List<StatusBarNotification> l : byPkg.values()) {
            for (StatusBarNotification s : l) {
                if (s.getKey().equals(key)) return s;
            }
        }
        return null;
    }

    static boolean dismiss(String key) {
        NotifCounter i = instance;
        if (i == null || key == null) return false;
        try {
            i.cancelNotification(key);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    static void dismissAll(String pkg) {
        NotifCounter i = instance;
        if (i == null) return;
        List<String> keys = new ArrayList<>();
        for (StatusBarNotification s : list(pkg)) {
            if (s.isClearable()) keys.add(s.getKey());
        }
        if (keys.isEmpty()) return;
        try {
            i.cancelNotifications(keys.toArray(new String[0]));
        } catch (Exception e) {
            // already gone
        }
    }
}
