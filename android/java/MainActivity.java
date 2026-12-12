package com.sirbigsad.tickerlauncher;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.SearchManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Process;
import android.os.StatFs;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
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
import java.io.InputStream;
import java.util.Calendar;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONArray;
import org.json.JSONObject;

/** The home screen. The screen itself is src/ (HTML, CSS, JS) shown in a WebView; this class is the phone side. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int BG = 0xFF0B0E11;
    private WebView web;
    private boolean ready = false;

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
        web.setHapticFeedbackEnabled(true);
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

    // ---- serving the screen and app icons --------------------------------------------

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
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.PNG, 100, out);
        b.recycle();
        byte[] png = out.toByteArray();
        icons.put(k, png);
        return png;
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
                Calendar cal = Calendar.getInstance();
                cal.set(Calendar.HOUR_OF_DAY, 0);
                cal.set(Calendar.MINUTE, 0);
                cal.set(Calendar.SECOND, 0);
                cal.set(Calendar.MILLISECOND, 0);
                UsageEvents ev = usm.queryEvents(cal.getTimeInMillis(), System.currentTimeMillis());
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
                    long mins = m.getValue() / 60000L;
                    if (mins > 0) o.put(m.getKey(), mins);
                }
            } catch (Exception ex) {
                // no usage records
            }
            return o.toString();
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

        @JavascriptInterface
        public void haptic() {
            runOnUiThread(() -> web.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS));
        }
    }
}
