package com.sirbigsad.tickerlauncher;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityOptions;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.SearchManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.LruCache;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** The home screen. The screen itself is src/ (HTML, CSS, JS) shown in a WebView; this class is the phone side. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int BG = 0xFF0B0E11;
    private static final int REQ_RESTORE = 21;
    private static final int KEEP_BACKUPS = 7;
    private WebView web;
    private boolean ready = false;
    private final Handler main = new Handler(Looper.getMainLooper());

    private volatile MediaController controller;
    private volatile byte[] artPng;
    private volatile String artKey = "";
    private volatile int artVersion = 0;

    private final LruCache<String, byte[]> icons = new LruCache<String, byte[]>(6 * 1024 * 1024) {
        @Override
        protected int sizeOf(String k, byte[] v) {
            return v.length;
        }
    };

    private final BroadcastReceiver packages = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            icons.evictAll();
            send("apps");
        }
    };

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(BG);
        getWindow().setNavigationBarColor(BG);

        web = new WebView(this);
        web.setBackgroundColor(BG);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setTextZoom(100);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                return serve(r.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                return !HOST.equals(r.getUrl().getHost());
            }

            @Override
            public void onPageFinished(WebView v, String url) {
                ready = true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "Native");
        setContentView(web);
        web.loadUrl("https://" + HOST + "/index.html");

        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_PACKAGE_ADDED);
        f.addAction(Intent.ACTION_PACKAGE_REMOVED);
        f.addAction(Intent.ACTION_PACKAGE_CHANGED);
        f.addAction(Intent.ACTION_PACKAGE_REPLACED);
        f.addDataScheme("package");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(packages, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(packages, f);

        NotifCounter.onChange = () -> runOnUiThread(() -> send("notifs"));
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (!NotifCounter.connected && hasNotif()) {
            try {
                NotificationListenerService.requestRebind(new ComponentName(this, NotifCounter.class));
            } catch (Exception e) {
                // the system binds it on its own
            }
        }
        if (ready) send("resume");
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        send("home");
    }

    @Override
    public void onBackPressed() {
        // A home screen never closes; the screen decides what Back does.
        send("back");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        send("perm");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code != REQ_RESTORE || result != RESULT_OK || data == null || data.getData() == null) return;
        String text = readText(data.getData(), 2 * 1024 * 1024);
        if (text == null) text = "";
        web.evaluateJavascript("window.T&&T.restore(" + JSONObject.quote(text) + ")", null);
    }

    @Override
    protected void onDestroy() {
        NotifCounter.onChange = null;
        try {
            unregisterReceiver(packages);
        } catch (Exception e) {
            // not registered
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }

    private void send(String name) {
        if (web != null) web.evaluateJavascript("window.T&&T.event('" + name + "')", null);
    }

    // ---- serving the screen, app icons and album art ----------------------------------

    private WebResourceResponse serve(Uri u) {
        if (!HOST.equals(u.getHost())) return null;
        try {
            List<String> seg = u.getPathSegments();
            if (seg.size() == 3 && "icon".equals(seg.get(0))) {
                String cls = seg.get(2);
                if (cls.endsWith(".png")) cls = cls.substring(0, cls.length() - 4);
                byte[] png = icon(seg.get(1), cls);
                if (png == null) return notFound();
                return new WebResourceResponse("image/png", null, new ByteArrayInputStream(png));
            }
            if (seg.size() == 1 && "art.png".equals(seg.get(0))) {
                byte[] png = artPng;
                if (png == null) return notFound();
                return new WebResourceResponse("image/png", null, new ByteArrayInputStream(png));
            }
            String path = u.getPath();
            if (path == null || path.equals("/") || path.isEmpty()) path = "/index.html";
            String name = path.substring(1);
            if (name.contains("..")) return notFound();
            InputStream in = getAssets().open(name);
            String type = mime(name);
            return new WebResourceResponse(type, type.startsWith("text") || type.endsWith("javascript") ? "utf-8" : null, in);
        } catch (Exception e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        WebResourceResponse r = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
        r.setStatusCodeAndReasonPhrase(404, "Not found");
        return r;
    }

    private static String mime(String n) {
        if (n.endsWith(".html")) return "text/html";
        if (n.endsWith(".css")) return "text/css";
        if (n.endsWith(".js")) return "application/javascript";
        if (n.endsWith(".ttf")) return "font/ttf";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".txt")) return "text/plain";
        return "application/octet-stream";
    }

    private byte[] icon(String pkg, String cls) {
        String k = pkg + "/" + cls;
        byte[] hit = icons.get(k);
        if (hit != null) return hit;
        PackageManager pm = getPackageManager();
        Drawable d;
        try {
            d = pm.getActivityIcon(new ComponentName(pkg, cls));
        } catch (Exception e) {
            try {
                d = pm.getApplicationIcon(pkg);
            } catch (Exception e2) {
                return null;
            }
        }
        int size = 144;
        Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        d.setBounds(0, 0, size, size);
        d.draw(c);
        byte[] png = toPng(b);
        b.recycle();
        icons.put(k, png);
        return png;
    }

    private static byte[] toPng(Bitmap b) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, out);
        return out.toByteArray();
    }

    // ---- checks -----------------------------------------------------------------------

    private boolean hasUsage() {
        AppOpsManager ops = (AppOpsManager) getSystemService(Context.APP_OPS_SERVICE);
        if (ops == null) return false;
        int mode = Build.VERSION.SDK_INT >= 29
            ? ops.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getPackageName())
            : ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getPackageName());
        if (mode == AppOpsManager.MODE_DEFAULT) {
            return checkSelfPermission(Manifest.permission.PACKAGE_USAGE_STATS) == PackageManager.PERMISSION_GRANTED;
        }
        return mode == AppOpsManager.MODE_ALLOWED;
    }

    private boolean hasNotif() {
        String flat = Settings.Secure.getString(getContentResolver(), "enabled_notification_listeners");
        if (flat == null || flat.isEmpty()) return false;
        ComponentName me = new ComponentName(this, NotifCounter.class);
        for (String s : flat.split(":")) {
            if (me.equals(ComponentName.unflattenFromString(s))) return true;
        }
        return false;
    }

    private boolean hasContacts() {
        return checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
    }

    private boolean isDefaultHome() {
        Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        ResolveInfo r = getPackageManager().resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY);
        return r != null && r.activityInfo != null && getPackageName().equals(r.activityInfo.packageName);
    }

    private void start(Intent i) {
        try {
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        } catch (Exception e) {
            // nothing on this phone can open it
        }
    }

    private boolean tryStart(Intent i) {
        try {
            startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Opens what a notification or music player points at. Ticker is on screen, so it may start other apps. */
    private boolean sendPending(PendingIntent pi) {
        if (pi == null) return false;
        try {
            if (Build.VERSION.SDK_INT >= 34) {
                ActivityOptions o = ActivityOptions.makeBasic();
                o.setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED);
                pi.send(this, 0, null, null, null, null, o.toBundle());
            } else {
                pi.send();
            }
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    private void openPage(String kind) {
        String me = getPackageName();
        boolean ok = false;
        switch (kind) {
            case "usage":
                ok = tryStart(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, Uri.parse("package:" + me)))
                    || tryStart(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS));
                break;
            case "notif":
                if (Build.VERSION.SDK_INT >= 30) {
                    ok = tryStart(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
                        .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, new ComponentName(this, NotifCounter.class).flattenToString()));
                }
                if (!ok) ok = tryStart(new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS));
                break;
            case "home":
                ok = tryStart(new Intent(Settings.ACTION_HOME_SETTINGS));
                break;
            case "battery":
                ok = tryStart(new Intent(Intent.ACTION_POWER_USAGE_SUMMARY));
                break;
            case "alarms":
                ok = tryStart(new Intent(AlarmClock.ACTION_SHOW_ALARMS));
                break;
            case "storage":
                ok = tryStart(new Intent(Settings.ACTION_INTERNAL_STORAGE_SETTINGS));
                break;
            case "wellbeing": {
                Intent w = getPackageManager().getLaunchIntentForPackage("com.google.android.apps.wellbeing");
                if (w == null) w = getPackageManager().getLaunchIntentForPackage("com.samsung.android.forest");
                ok = w != null && tryStart(w);
                break;
            }
            default:
                break;
        }
        if (!ok) start(new Intent(Settings.ACTION_SETTINGS));
    }

    private void putDefault(JSONObject o, String name, Intent i) {
        try {
            PackageManager pm = getPackageManager();
            ResolveInfo r = pm.resolveActivity(i, PackageManager.MATCH_DEFAULT_ONLY);
            String p = r == null || r.activityInfo == null ? null : r.activityInfo.packageName;
            if (p == null || "android".equals(p)) {
                List<ResolveInfo> all = pm.queryIntentActivities(i, PackageManager.MATCH_DEFAULT_ONLY);
                if (all.isEmpty() || all.get(0).activityInfo == null) return;
                p = all.get(0).activityInfo.packageName;
            }
            Intent li = pm.getLaunchIntentForPackage(p);
            if (li == null || li.getComponent() == null) return;
            JSONObject a = new JSONObject();
            a.put("p", p);
            a.put("c", li.getComponent().getClassName());
            o.put(name, a);
        } catch (Exception e) {
            // leave that dock slot empty
        }
    }

    private String appLabel(String pkg) {
        try {
            PackageManager pm = getPackageManager();
            return pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString();
        } catch (Exception e) {
            return pkg;
        }
    }

    // ---- notifications ----------------------------------------------------------------

    private static String clip(CharSequence s, int max) {
        if (s == null) return "";
        String t = s.toString().trim();
        return t.length() > max ? t.substring(0, max - 1) + "…" : t;
    }

    /** The reply button of a notification, if it has one you can type into. */
    private static Notification.Action replyAction(Notification n) {
        if (n == null || n.actions == null) return null;
        for (Notification.Action a : n.actions) {
            RemoteInput[] ri = a.getRemoteInputs();
            if (ri == null || a.actionIntent == null) continue;
            for (RemoteInput r : ri) {
                if (r.getAllowFreeFormInput()) return a;
            }
        }
        return null;
    }

    // ---- usage ------------------------------------------------------------------------

    private static long startOfToday() {
        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, 0);
        cal.set(Calendar.MINUTE, 0);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        return cal.getTimeInMillis();
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }

    // ---- backups ----------------------------------------------------------------------

    private String writeBackup(String json) {
        String name = "ticker-backup-" + new SimpleDateFormat("yyyy-MM-dd-HHmm", Locale.US).format(new Date()) + ".json";
        byte[] bytes = json.getBytes(StandardCharsets.UTF_8);
        try {
            if (Build.VERSION.SDK_INT >= 29) {
                String folder = Environment.DIRECTORY_DOWNLOADS + "/Ticker";
                ContentValues v = new ContentValues();
                v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
                v.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                v.put(MediaStore.MediaColumns.RELATIVE_PATH, folder);
                Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
                if (uri == null) return "";
                try (OutputStream o = getContentResolver().openOutputStream(uri)) {
                    if (o == null) return "";
                    o.write(bytes);
                }
                pruneBackups(folder + "/");
                return "Downloads/Ticker";
            }
            File dir = new File(getExternalFilesDir(null), "backups");
            if (!dir.exists() && !dir.mkdirs()) return "";
            try (FileOutputStream o = new FileOutputStream(new File(dir, name))) {
                o.write(bytes);
            }
            File[] all = dir.listFiles((d, n) -> n.startsWith("ticker-backup-"));
            if (all != null && all.length > KEEP_BACKUPS) {
                Arrays.sort(all, (a, b) -> Long.compare(b.lastModified(), a.lastModified()));
                for (int i = KEEP_BACKUPS; i < all.length; i++) {
                    if (!all[i].delete()) break;
                }
            }
            return "Ticker's app folder";
        } catch (Exception e) {
            return "";
        }
    }

    /** Keeps only the newest backups Ticker made. */
    private void pruneBackups(String relativePath) {
        if (Build.VERSION.SDK_INT < 29) return;
        Uri base = MediaStore.Downloads.EXTERNAL_CONTENT_URI;
        String[] cols = { MediaStore.MediaColumns._ID };
        String where = MediaStore.MediaColumns.RELATIVE_PATH + "=? AND " + MediaStore.MediaColumns.DISPLAY_NAME + " LIKE ?";
        String[] args = { relativePath, "ticker-backup-%" };
        List<Long> ids = new ArrayList<>();
        try (Cursor c = getContentResolver().query(base, cols, where, args, MediaStore.MediaColumns.DATE_ADDED + " DESC")) {
            while (c != null && c.moveToNext()) ids.add(c.getLong(0));
        } catch (Exception e) {
            return;
        }
        for (int i = KEEP_BACKUPS; i < ids.size(); i++) {
            try {
                getContentResolver().delete(ContentUris.withAppendedId(base, ids.get(i)), null, null);
            } catch (Exception e) {
                // leave it
            }
        }
    }

    private String readText(Uri uri, int max) {
        try (InputStream in = getContentResolver().openInputStream(uri)) {
            if (in == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) {
                out.write(buf, 0, n);
                if (out.size() > max) return null;
            }
            return new String(out.toByteArray(), StandardCharsets.UTF_8);
        } catch (Exception e) {
            return null;
        }
    }

    // ---- music ------------------------------------------------------------------------

    /** Playing, or on its way to playing (starting, buffering, skipping). */
    private static boolean isPlaying(int st) {
        return st == PlaybackState.STATE_PLAYING || st == PlaybackState.STATE_BUFFERING || st == PlaybackState.STATE_CONNECTING
            || st == PlaybackState.STATE_SKIPPING_TO_NEXT || st == PlaybackState.STATE_SKIPPING_TO_PREVIOUS
            || st == PlaybackState.STATE_SKIPPING_TO_QUEUE_ITEM || st == PlaybackState.STATE_FAST_FORWARDING
            || st == PlaybackState.STATE_REWINDING;
    }

    /** The player to show: a playing one first, and the same app as last time when there's a tie. */
    private MediaController pickController() {
        if (!hasNotif()) return null;
        try {
            MediaSessionManager m = (MediaSessionManager) getSystemService(Context.MEDIA_SESSION_SERVICE);
            List<MediaController> list = m.getActiveSessions(new ComponentName(this, NotifCounter.class));
            MediaController last = controller;
            String lastPkg = last == null ? null : last.getPackageName();
            MediaController playing = null;
            MediaController paused = null;
            for (MediaController c : list) {
                PlaybackState s = c.getPlaybackState();
                if (s == null) continue;
                int st = s.getState();
                boolean same = c.getPackageName().equals(lastPkg);
                if (isPlaying(st)) {
                    if (same) return c;
                    if (playing == null) playing = c;
                } else if (st == PlaybackState.STATE_PAUSED) {
                    if (paused == null || same) paused = c;
                }
            }
            return playing != null ? playing : paused;
        } catch (Exception e) {
            return null;
        }
    }

    /** "light": the phone's own touch feedback (falls back to a short buzz). "strong": always a firmer buzz. */
    private void vibrate(String kind, String mode) {
        boolean strong = "strong".equals(mode);
        if (!strong && web != null) {
            int c = "heavy".equals(kind) ? HapticFeedbackConstants.LONG_PRESS
                : "click".equals(kind) ? HapticFeedbackConstants.VIRTUAL_KEY : HapticFeedbackConstants.KEYBOARD_TAP;
            if (web.performHapticFeedback(c, HapticFeedbackConstants.FLAG_IGNORE_VIEW_SETTING)) return;
        }
        try {
            Vibrator v = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
            if (v == null || !v.hasVibrator()) return;
            long ms = "heavy".equals(kind) ? (strong ? 60 : 35) : "click".equals(kind) ? (strong ? 40 : 22) : (strong ? 26 : 12);
            int amp = strong && v.hasAmplitudeControl() ? 255 : VibrationEffect.DEFAULT_AMPLITUDE;
            VibrationEffect e = VibrationEffect.createOneShot(ms, amp);
            if (!strong && Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_TOUCH));
            else v.vibrate(e);
        } catch (Exception e) {
            // no vibration
        }
    }

    private static String firstText(MediaMetadata md, String... keys) {
        for (String k : keys) {
            CharSequence v = md.getText(k);
            if (v != null && v.length() > 0) return v.toString();
        }
        return "";
    }

    /** What the screen can ask the phone. Every method runs on a background thread. */
    private class Bridge {
        @JavascriptInterface
        public String apps() {
            PackageManager pm = getPackageManager();
            Intent i = new Intent(Intent.ACTION_MAIN, null);
            i.addCategory(Intent.CATEGORY_LAUNCHER);
            JSONArray out = new JSONArray();
            for (ResolveInfo r : pm.queryIntentActivities(i, 0)) {
                if (r.activityInfo == null) continue;
                String p = r.activityInfo.packageName;
                if (p.equals(getPackageName())) continue;
                try {
                    CharSequence l = r.loadLabel(pm);
                    JSONObject o = new JSONObject();
                    o.put("p", p);
                    o.put("c", r.activityInfo.name);
                    o.put("l", l == null ? p : l.toString().trim());
                    out.put(o);
                } catch (Exception e) {
                    // skip this one
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public String defaults() {
            JSONObject o = new JSONObject();
            putDefault(o, "phone", new Intent(Intent.ACTION_DIAL));
            putDefault(o, "messages", new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:")));
            putDefault(o, "browser", new Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")));
            putDefault(o, "camera", new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA));
            return o.toString();
        }

        @JavascriptInterface
        public boolean launch(String p, String c) {
            Intent i = new Intent(Intent.ACTION_MAIN);
            i.addCategory(Intent.CATEGORY_LAUNCHER);
            i.setComponent(new ComponentName(p, c));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
            if (tryStart(i)) return true;
            Intent alt = getPackageManager().getLaunchIntentForPackage(p);
            return alt != null && tryStart(alt);
        }

        @JavascriptInterface
        public String status() {
            JSONObject o = new JSONObject();
            try {
                o.put("sdk", Build.VERSION.SDK_INT);
                Intent b = Build.VERSION.SDK_INT >= 33
                    ? registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED), Context.RECEIVER_NOT_EXPORTED)
                    : registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
                if (b != null) {
                    int lv = b.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
                    int sc = b.getIntExtra(BatteryManager.EXTRA_SCALE, 100);
                    int st = b.getIntExtra(BatteryManager.EXTRA_STATUS, -1);
                    o.put("battery", lv < 0 || sc <= 0 ? -1 : Math.round(lv * 100f / sc));
                    o.put("charging", st == BatteryManager.BATTERY_STATUS_CHARGING || st == BatteryManager.BATTERY_STATUS_FULL);
                }
            } catch (Exception e) {
                // no battery reading
            }
            try {
                StatFs fs = new StatFs(Environment.getDataDirectory().getPath());
                long total = fs.getTotalBytes();
                long free = fs.getAvailableBytes();
                o.put("storage", total > 0 ? Math.round((total - free) * 100.0 / total) : -1);
            } catch (Exception e) {
                // no storage reading
            }
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                AlarmManager.AlarmClockInfo next = am == null ? null : am.getNextAlarmClock();
                o.put("alarm", next == null ? 0 : next.getTriggerTime());
                o.put("usage", hasUsage());
                o.put("notif", hasNotif());
                o.put("contacts", hasContacts());
                o.put("isDefault", isDefaultHome());
            } catch (Exception e) {
                // leave the rest out
            }
            return o.toString();
        }

        /** Minutes each app was on screen since midnight, from Android's usage records. */
        @JavascriptInterface
        public String usage() {
            JSONObject o = new JSONObject();
            if (!hasUsage()) return o.toString();
            try {
                UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                UsageEvents ev = usm.queryEvents(startOfToday(), System.currentTimeMillis());
                Map<String, Long> open = new HashMap<>();
                Map<String, Long> total = new HashMap<>();
                UsageEvents.Event e = new UsageEvents.Event();
                while (ev.hasNextEvent()) {
                    ev.getNextEvent(e);
                    int t = e.getEventType();
                    String p = e.getPackageName();
                    String k = p + "/" + e.getClassName();
                    if (t == 1) {
                        open.put(k, e.getTimeStamp());           // came on screen
                    } else if (t == 2 || t == 23) {
                        Long since = open.remove(k);             // left the screen
                        if (since != null) total.merge(p, e.getTimeStamp() - since, Long::sum);
                    }
                }
                for (Map.Entry<String, Long> m : total.entrySet()) {
                    double mins = round1(m.getValue() / 60000.0);
                    if (mins >= 0.1) o.put(m.getKey(), mins);
                }
            } catch (Exception ex) {
                // no usage records
            }
            return o.toString();
        }

        /**
         * The last 7 days, oldest first, per app: "d" is minutes for the whole day and
         * "c" is minutes up to the same time of day as now, so today can be compared fairly.
         */
        @JavascriptInterface
        public String history() {
            JSONObject out = new JSONObject();
            if (!hasUsage()) return out.toString();
            try {
                long today = startOfToday();
                long sinceMidnight = System.currentTimeMillis() - today;
                long[] day = new long[8];
                for (int i = 0; i < 8; i++) {
                    Calendar c = Calendar.getInstance();
                    c.setTimeInMillis(today);
                    c.add(Calendar.DAY_OF_YEAR, i - 7);
                    day[i] = c.getTimeInMillis();
                }
                UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                UsageEvents ev = usm.queryEvents(day[0], today);
                Map<String, Long> open = new HashMap<>();
                Map<String, double[]> full = new HashMap<>();
                Map<String, double[]> cut = new HashMap<>();
                UsageEvents.Event e = new UsageEvents.Event();
                while (ev.hasNextEvent()) {
                    ev.getNextEvent(e);
                    int t = e.getEventType();
                    String p = e.getPackageName();
                    String k = p + "/" + e.getClassName();
                    if (t == 1) {
                        open.put(k, e.getTimeStamp());
                    } else if (t == 2 || t == 23) {
                        Long s0 = open.remove(k);
                        if (s0 == null) continue;
                        long s = s0;
                        long en = e.getTimeStamp();
                        double[] f = full.computeIfAbsent(p, x -> new double[7]);
                        double[] cu = cut.computeIfAbsent(p, x -> new double[7]);
                        for (int i = 0; i < 7; i++) {
                            long ds = day[i];
                            long de = day[i + 1];
                            long a = Math.max(s, ds);
                            long b = Math.min(en, de);
                            if (b > a) f[i] += (b - a) / 60000.0;
                            long ce = Math.min(de, ds + sinceMidnight);
                            long b2 = Math.min(en, ce);
                            if (b2 > a) cu[i] += (b2 - a) / 60000.0;
                        }
                    }
                }
                for (Map.Entry<String, double[]> m : full.entrySet()) {
                    double[] f = m.getValue();
                    double[] cu = cut.get(m.getKey());
                    JSONArray d = new JSONArray();
                    JSONArray c = new JSONArray();
                    double sum = 0;
                    for (int i = 0; i < 7; i++) {
                        d.put(round1(f[i]));
                        c.put(round1(cu[i]));
                        sum += f[i];
                    }
                    if (sum < 0.5) continue;
                    JSONObject o = new JSONObject();
                    o.put("d", d);
                    o.put("c", c);
                    out.put(m.getKey(), o);
                }
            } catch (Exception ex) {
                // no usage records
            }
            return out.toString();
        }

        @JavascriptInterface
        public String notifs() {
            JSONObject o = new JSONObject();
            try {
                for (Map.Entry<String, Integer> m : NotifCounter.counts.entrySet()) o.put(m.getKey(), m.getValue().intValue());
            } catch (Exception e) {
                // none yet
            }
            return o.toString();
        }

        /** The waiting notifications of one app, newest first: who, what, when, and whether you can reply. */
        @JavascriptInterface
        public String notifList(String pkg) {
            JSONArray out = new JSONArray();
            String fallback = appLabel(pkg);
            for (StatusBarNotification s : NotifCounter.list(pkg)) {
                if (out.length() >= 20) break;
                try {
                    Notification n = s.getNotification();
                    Bundle x = n.extras;
                    CharSequence title = x == null ? null : x.getCharSequence(Notification.EXTRA_TITLE);
                    CharSequence text = x == null ? null : x.getCharSequence(Notification.EXTRA_TEXT);
                    if ((text == null || text.length() == 0) && x != null) text = x.getCharSequence(Notification.EXTRA_BIG_TEXT);
                    JSONObject o = new JSONObject();
                    o.put("k", s.getKey());
                    o.put("who", title == null || title.length() == 0 ? fallback : clip(title, 80));
                    o.put("text", clip(text, 240));
                    o.put("t", s.getPostTime());
                    o.put("reply", replyAction(n) != null);
                    o.put("clear", s.isClearable());
                    out.put(o);
                } catch (Exception e) {
                    // skip this one
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public boolean dismiss(String key) {
            return NotifCounter.dismiss(key);
        }

        @JavascriptInterface
        public void dismissAll(String pkg) {
            NotifCounter.dismissAll(pkg);
        }

        @JavascriptInterface
        public void openNotif(String key) {
            runOnUiThread(() -> {
                StatusBarNotification s = NotifCounter.find(key);
                if (s == null) return;
                Notification n = s.getNotification();
                if (sendPending(n.contentIntent)) {
                    if ((n.flags & Notification.FLAG_AUTO_CANCEL) != 0) NotifCounter.dismiss(key);
                    return;
                }
                Intent li = getPackageManager().getLaunchIntentForPackage(s.getPackageName());
                if (li != null) start(li);
            });
        }

        /** Sends a reply through the notification's own reply button, the same way the notification shade does. */
        @JavascriptInterface
        public boolean reply(String key, String text) {
            if (text == null || text.trim().isEmpty()) return false;
            StatusBarNotification s = NotifCounter.find(key);
            if (s == null) return false;
            Notification.Action a = replyAction(s.getNotification());
            if (a == null) return false;
            try {
                RemoteInput target = null;
                for (RemoteInput r : a.getRemoteInputs()) {
                    if (r.getAllowFreeFormInput()) { target = r; break; }
                }
                if (target == null) return false;
                Intent intent = new Intent();
                Bundle results = new Bundle();
                results.putCharSequence(target.getResultKey(), text.trim());
                RemoteInput.addResultsToIntent(new RemoteInput[] { target }, intent, results);
                a.actionIntent.send(MainActivity.this, 0, intent);
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        /** What is playing right now, if anything. */
        @JavascriptInterface
        public String media() {
            JSONObject o = new JSONObject();
            MediaController c = pickController();
            controller = c;
            if (c == null) return o.toString();
            try {
                MediaMetadata md = c.getMetadata();
                PlaybackState st = c.getPlaybackState();
                if (md == null || st == null) return o.toString();
                String title = firstText(md, MediaMetadata.METADATA_KEY_TITLE, MediaMetadata.METADATA_KEY_DISPLAY_TITLE);
                if (title.isEmpty()) return o.toString();
                o.put("pkg", c.getPackageName());
                o.put("title", title);
                o.put("artist", firstText(md, MediaMetadata.METADATA_KEY_ARTIST, MediaMetadata.METADATA_KEY_ALBUM_ARTIST, MediaMetadata.METADATA_KEY_DISPLAY_SUBTITLE));
                o.put("playing", isPlaying(st.getState()));
                o.put("pos", st.getPosition());
                o.put("at", st.getLastPositionUpdateTime());
                o.put("now", SystemClock.elapsedRealtime());
                o.put("speed", st.getPlaybackSpeed() == 0 ? 1.0 : st.getPlaybackSpeed());
                o.put("dur", Math.max(0, md.getLong(MediaMetadata.METADATA_KEY_DURATION)));
                Bitmap art = md.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART);
                if (art == null) art = md.getBitmap(MediaMetadata.METADATA_KEY_ART);
                if (art == null) art = md.getBitmap(MediaMetadata.METADATA_KEY_DISPLAY_ICON);
                if (art != null) {
                    // Players hand over a fresh copy of the same picture often; only redo it when the track changes.
                    String key = c.getPackageName() + "|" + title + "|" + art.getWidth() + "x" + art.getHeight();
                    if (!key.equals(artKey) || artPng == null) {
                        Bitmap small = Bitmap.createScaledBitmap(art, 160, 160, true);
                        artPng = toPng(small);
                        if (small != art) small.recycle();
                        artKey = key;
                        artVersion += 1;
                    }
                    o.put("art", artVersion);
                }
            } catch (Exception e) {
                return "{}";
            }
            return o.toString();
        }

        @JavascriptInterface
        public void mediaCmd(String cmd) {
            runOnUiThread(() -> {
                MediaController c = controller != null ? controller : pickController();
                if (c == null) return;
                try {
                    MediaController.TransportControls t = c.getTransportControls();
                    if ("play".equals(cmd)) t.play();
                    else if ("pause".equals(cmd)) t.pause();
                    else if ("next".equals(cmd)) t.skipToNext();
                    else if ("prev".equals(cmd)) t.skipToPrevious();
                } catch (Exception e) {
                    // the player went away
                }
                main.postDelayed(() -> send("media"), 400);
                main.postDelayed(() -> send("media"), 1200);
            });
        }

        @JavascriptInterface
        public void mediaOpen() {
            runOnUiThread(() -> {
                MediaController c = controller != null ? controller : pickController();
                if (c == null) return;
                if (sendPending(c.getSessionActivity())) return;
                Intent li = getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                if (li != null) start(li);
            });
        }

        @JavascriptInterface
        public String contacts(String q) {
            JSONArray out = new JSONArray();
            if (!hasContacts() || q == null || q.trim().isEmpty()) return out.toString();
            String[] cols = {
                ContactsContract.Contacts._ID,
                ContactsContract.Contacts.LOOKUP_KEY,
                ContactsContract.Contacts.DISPLAY_NAME_PRIMARY
            };
            Uri uri = Uri.withAppendedPath(ContactsContract.Contacts.CONTENT_FILTER_URI, Uri.encode(q.trim()));
            try (Cursor c = getContentResolver().query(uri, cols, null, null, ContactsContract.Contacts.DISPLAY_NAME_PRIMARY)) {
                while (c != null && c.moveToNext() && out.length() < 5) {
                    JSONObject o = new JSONObject();
                    o.put("id", c.getLong(0));
                    o.put("k", c.getString(1));
                    o.put("n", c.getString(2));
                    out.put(o);
                }
            } catch (Exception e) {
                // no contacts
            }
            return out.toString();
        }

        @JavascriptInterface
        public void openContact(String id, String key) {
            runOnUiThread(() -> {
                try {
                    start(new Intent(Intent.ACTION_VIEW, ContactsContract.Contacts.getLookupUri(Long.parseLong(id), key)));
                } catch (Exception e) {
                    // contact gone
                }
            });
        }

        @JavascriptInterface
        public void askContacts() {
            runOnUiThread(() -> requestPermissions(new String[] { Manifest.permission.READ_CONTACTS }, 7));
        }

        @JavascriptInterface
        public void open(String kind) {
            runOnUiThread(() -> openPage(kind));
        }

        @JavascriptInterface
        public void info(String p) {
            runOnUiThread(() -> start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + p))));
        }

        @JavascriptInterface
        public void uninstall(String p) {
            runOnUiThread(() -> start(new Intent(Intent.ACTION_DELETE, Uri.parse("package:" + p))));
        }

        @JavascriptInterface
        public void webSearch(String q) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_WEB_SEARCH).putExtra(SearchManager.QUERY, q);
                if (!tryStart(i)) start(new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.google.com/search?q=" + Uri.encode(q))));
            });
        }

        /** Pull down the notification shade. */
        @JavascriptInterface
        public void shade() {
            runOnUiThread(() -> {
                try {
                    Object sb = getSystemService("statusbar");
                    Class.forName("android.app.StatusBarManager").getMethod("expandNotificationsPanel").invoke(sb);
                } catch (Exception e) {
                    // this phone doesn't allow it
                }
            });
        }

        /** A short vibration: "tick" for scrolling and toggles, "click" for actions, "heavy" for big moments. */
        @JavascriptInterface
        public void buzz(String kind, String mode) {
            runOnUiThread(() -> vibrate(kind, mode));
        }

        /** Saves a backup file and returns where it went, or "" if it couldn't. */
        @JavascriptInterface
        public String backup(String json) {
            if (json == null || json.length() > 1024 * 1024) return "";
            return writeBackup(json);
        }

        /** Lets you pick a backup file; the screen gets it through T.restore(). */
        @JavascriptInterface
        public void pickBackup() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[] { "application/json", "text/plain", "application/octet-stream" });
                try {
                    startActivityForResult(i, REQ_RESTORE);
                } catch (Exception e) {
                    // no file picker
                }
            });
        }
    }
}
