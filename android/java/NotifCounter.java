package com.sirbigsad.tickerlauncher;

import android.app.Notification;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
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
    /** A call is ringing or going on (the phone app or a calling app shows one): the package, or "". */
    static volatile String callPkg = "";
    /** Ongoing notifications worth a live card on the lock screen: deliveries, rides, timers, navigation, progress. */
    static volatile List<StatusBarNotification> live = Collections.emptyList();
    private static final Set<String> LIVE_APPS = new HashSet<>(Arrays.asList(
        "com.ubercab", "com.ubercab.eats", "com.dd.doordash", "com.grubhub.android", "com.lyft.android",
        "com.instacart.client", "com.postmates.android", "com.gopuff.app", "com.starbucks.mobilecard",
        "com.dutchbros.loyalty", "com.mcdonalds.app", "com.dominos", "com.chipotle.ordering", "com.tacobell.ordering"));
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
        callPkg = "";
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
        List<StatusBarNotification> lv = new ArrayList<>();
        String call = "";
        try {
            StatusBarNotification[] all = getActiveNotifications();
            if (all != null) {
                for (StatusBarNotification s : all) {
                    Notification cn = s.getNotification();
                    if (cn != null && Notification.CATEGORY_CALL.equals(cn.category)) call = s.getPackageName();
                    if (s.isOngoing()) {                              // music players, downloads, etc.
                        if (isLive(s)) lv.add(s);
                        continue;
                    }
                    Notification n = s.getNotification();
                    if (n != null && (n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) continue;
                    if (isMedia(s)) continue;                         // what's playing: the music card shows it
                    if (isFiller(s)) continue;                        // "1 more notification" and other empty system markers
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
        lv.sort((a, b) -> Long.compare(b.getPostTime(), a.getPostTime()));
        callPkg = call;
        counts = m;
        byPkg = lists;
        live = lv;
        changed();
    }

    private boolean isLive(StatusBarNotification s) {
        Notification n = s.getNotification();
        if (n == null || s.getPackageName().equals(getPackageName())) return false;
        if ((n.flags & Notification.FLAG_GROUP_SUMMARY) != 0) return false;
        if (Notification.CATEGORY_TRANSPORT.equals(n.category) || Notification.CATEGORY_CALL.equals(n.category)) return false;
        Bundle x = n.extras;
        if (x == null || isMedia(s)) return false;   // music and videos have their own card
        if (LIVE_APPS.contains(s.getPackageName())) return true;
        boolean progress = x.getInt(Notification.EXTRA_PROGRESS_MAX, 0) > 0 || x.getBoolean(Notification.EXTRA_PROGRESS_INDETERMINATE, false);
        boolean clock = x.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER, false);
        boolean kind = Notification.CATEGORY_NAVIGATION.equals(n.category) || Notification.CATEGORY_PROGRESS.equals(n.category)
            || Notification.CATEGORY_ALARM.equals(n.category) || "stopwatch".equals(n.category);
        boolean promoted = Build.VERSION.SDK_INT >= 36 && (n.flags & 0x00040000) != 0;   // Android 16 live updates
        return progress || clock || kind || promoted;
    }

    /**
     * A notification for something playing (music, a video, a podcast). Paused players stop being "ongoing",
     * and Samsung also posts its own copy from System UI ("MediaOngoingActivity"), so both are caught here.
     */
    static boolean isMedia(StatusBarNotification s) {
        Notification n = s.getNotification();
        if (n == null) return false;
        if (Notification.CATEGORY_TRANSPORT.equals(n.category)) return true;
        Bundle x = n.extras;
        if (x != null) {
            if (x.containsKey(Notification.EXTRA_MEDIA_SESSION)) return true;
            String tpl = x.getString(Notification.EXTRA_TEMPLATE);
            if (tpl != null && tpl.contains("Media")) return true;
        }
        if ("com.android.systemui".equals(s.getPackageName())) {
            String ch = n.getChannelId() == null ? "" : n.getChannelId().toLowerCase(Locale.ROOT);
            CharSequence t = x == null ? null : x.getCharSequence(Notification.EXTRA_TITLE);
            String title = t == null ? "" : t.toString().toLowerCase(Locale.ROOT);
            return ch.contains("media") || title.contains("media") || title.contains("ongoingactivity");
        }
        return false;
    }

    /**
     * Not a real notification: the phone's own "1 more notification" marker (Samsung posts it from System UI),
     * or a System UI entry with nothing to read and nothing to open.
     */
    static boolean isFiller(StatusBarNotification s) {
        Notification n = s.getNotification();
        if (n == null) return true;
        Bundle x = n.extras;
        CharSequence t = x == null ? null : x.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence b = x == null ? null : x.getCharSequence(Notification.EXTRA_TEXT);
        String title = t == null ? "" : t.toString().trim();
        String text = b == null ? "" : b.toString().trim();
        if (title.matches("(?i)\\+?\\d+ more notifications?") || text.matches("(?i)\\+?\\d+ more notifications?")) return true;
        String p = s.getPackageName();
        boolean system = "com.android.systemui".equals(p) || "android".equals(p);
        return system && text.isEmpty() && n.contentIntent == null;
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
        for (StatusBarNotification s : live) {
            if (s.getKey().equals(key)) return s;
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
