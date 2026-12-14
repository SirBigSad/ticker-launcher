package com.sirbigsad.tickerlauncher;

import android.Manifest;
import android.app.Activity;
import android.app.ActivityOptions;
import android.app.AlarmManager;
import android.app.AppOpsManager;
import android.app.KeyguardManager;
import android.app.Notification;
import android.app.PendingIntent;
import android.app.RecoverableSecurityException;
import android.app.RemoteInput;
import android.app.SearchManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStats;
import android.app.usage.UsageStatsManager;
import android.app.usage.NetworkStats;
import android.app.usage.NetworkStatsManager;
import android.content.BroadcastReceiver;
import android.content.ClipData;
import android.content.ClipDescription;
import android.content.ClipboardManager;
import android.content.SharedPreferences;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.UriPermission;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ActivityInfo;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.ContentObserver;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.PorterDuff;
import android.graphics.PorterDuffColorFilter;
import android.graphics.drawable.AdaptiveIconDrawable;
import android.graphics.Rect;
import android.util.Size;
import android.hardware.Sensor;
import android.hardware.biometrics.BiometricManager;
import android.hardware.biometrics.BiometricPrompt;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.location.Location;
import android.location.LocationManager;
import android.net.ConnectivityManager;
import android.provider.CalendarContract;
import android.graphics.drawable.Drawable;
import android.media.MediaMetadata;
import android.media.audiofx.Visualizer;
import android.media.session.MediaController;
import android.media.session.MediaSessionManager;
import android.media.session.PlaybackState;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraManager;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.CancellationSignal;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.Process;
import android.os.StatFs;
import android.os.SystemClock;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.AlarmClock;
import android.provider.ContactsContract;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import android.util.DisplayMetrics;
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
import java.net.HttpURLConnection;
import java.net.URL;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

/** The home screen. The screen itself is src/ (HTML, CSS, JS) shown in a WebView; this class is the phone side. */
public class MainActivity extends Activity {
    static final String HOST = "appassets.androidplatform.net";
    private static final int BG = 0xFF0B0E11;
    private static final int REQ_RESTORE = 21;
    private static final int REQ_AUTH = 22;
    private static final int REQ_TREE = 23;
    private static final int REQ_SHOTDEL = 24;
    private final Handler shotHandler = new Handler(Looper.getMainLooper());
    private final Runnable shotPing = () -> send("shot");
    /** A new picture was saved (a screenshot, maybe): tell the screen, once things settle. */
    private final ContentObserver shotWatch = new ContentObserver(new Handler(Looper.getMainLooper())) {
        @Override
        public void onChange(boolean self) {
            shotHandler.removeCallbacks(shotPing);
            shotHandler.postDelayed(shotPing, 700);
        }
    };
    private static String weekJson = "{}";
    private static long weekAt = 0;
    private static volatile boolean weekBusy = false;
    private final BroadcastReceiver power = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            send(Intent.ACTION_POWER_CONNECTED.equals(i.getAction()) ? "plugged" : "power");
        }
    };
    private static String hourlyJson = "{}";
    private static long hourlyAt = 0;
    private static volatile boolean hourlyBusy = false;
    private static String idleJson = "{}";
    private static long idleAt = 0;
    private Visualizer viz;
    private float beatAvg = 0f;
    private float beatOut = 0f;
    private static long memoryDay = -1;
    private static String memoryJson = "{}";
    private CancellationSignal authCancel;
    private static final int KEEP_BACKUPS = 7;
    private WebView web;
    private boolean ready = false;
    private final Handler main = new Handler(Looper.getMainLooper());

    private volatile MediaController controller;
    // Shared by the home screen and the lock screen.
    private static volatile String weatherJson = "";
    private static volatile long weatherAt = 0;
    private static volatile boolean weatherBusy = false;
    private volatile int stepsToday = -1;
    private long stepsSent = 0;
    private volatile String dataJson = "";
    private volatile long dataAt = 0;
    private final SensorEventListener stepListener = new SensorEventListener() {
        @Override
        public void onSensorChanged(SensorEvent e) {
            onSteps((long) e.values[0]);
        }

        @Override
        public void onAccuracyChanged(Sensor s, int a) {
            // not needed
        }
    };
    private volatile byte[] artPng;
    private volatile String artKey = "";
    private volatile int artVersion = 0;

    private final LruCache<String, byte[]> icons = new LruCache<String, byte[]>(6 * 1024 * 1024) {
        @Override
        protected int sizeOf(String k, byte[] v) {
            return v.length;
        }
    };

    private final Runnable notifWatch = () -> runOnUiThread(() -> send("notifs"));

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
        web.loadUrl("https://" + HOST + "/" + page());

        IntentFilter f = new IntentFilter();
        f.addAction(Intent.ACTION_PACKAGE_ADDED);
        f.addAction(Intent.ACTION_PACKAGE_REMOVED);
        f.addAction(Intent.ACTION_PACKAGE_CHANGED);
        f.addAction(Intent.ACTION_PACKAGE_REPLACED);
        f.addDataScheme("package");
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(packages, f, Context.RECEIVER_EXPORTED);
        else registerReceiver(packages, f);

        IntentFilter pf = new IntentFilter();
        pf.addAction(Intent.ACTION_POWER_CONNECTED);
        pf.addAction(Intent.ACTION_POWER_DISCONNECTED);
        pf.addAction(Intent.ACTION_BATTERY_LOW);
        pf.addAction(Intent.ACTION_BATTERY_OKAY);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(power, pf, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(power, pf);

        if (!isLock()) {
            try {
                getContentResolver().registerContentObserver(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, true, shotWatch);
            } catch (Exception e) {
                // the shelf still checks when you come home
            }
        }

        NotifCounter.listeners.add(notifWatch);
        LockScreen.arm(this);
    }

    /** The page this screen shows. The lock screen shows lock.html. */
    protected String page() {
        return "index.html";
    }

    protected boolean isLock() {
        return false;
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
        startSteps();
        if (ready) send("resume");
    }

    @Override
    protected void onPause() {
        stopSteps();
        stopPulse();
        super.onPause();
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        send(isLock() ? "show" : "home");
    }

    @Override
    public void onBackPressed() {
        // A home screen never closes; the screen decides what Back does.
        send("back");
    }

    @Override
    public void onRequestPermissionsResult(int code, String[] perms, int[] results) {
        super.onRequestPermissionsResult(code, perms, results);
        startSteps();
        weatherAt = 0;
        send("perm");
    }

    @Override
    protected void onActivityResult(int code, int result, Intent data) {
        super.onActivityResult(code, result, data);
        if (code == REQ_AUTH) { send(result == RESULT_OK ? "auth:ok" : "auth:fail"); return; }
        if (code == REQ_SHOTDEL) { send(result == RESULT_OK ? "shotgone" : "shotkept"); return; }
        if (code == REQ_TREE) {
            if (result == RESULT_OK && data != null && data.getData() != null) {
                Uri tree = data.getData();
                try {
                    getContentResolver().takePersistableUriPermission(tree, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    getSharedPreferences("ticker", MODE_PRIVATE).edit().putString("backupTree", tree.toString()).apply();
                } catch (Exception e) {
                    // the folder can't be kept
                }
            }
            send("backupdir");
            return;
        }
        if (code != REQ_RESTORE || result != RESULT_OK || data == null || data.getData() == null) return;
        String text = readText(data.getData(), 2 * 1024 * 1024);
        if (text == null) text = "";
        web.evaluateJavascript("window.T&&T.restore(" + JSONObject.quote(text) + ")", null);
    }

    @Override
    protected void onDestroy() {
        NotifCounter.listeners.remove(notifWatch);
        try {
            getContentResolver().unregisterContentObserver(shotWatch);
            shotHandler.removeCallbacks(shotPing);
            unregisterReceiver(packages);
            unregisterReceiver(power);
        } catch (Exception e) {
            // not registered
        }
        if (web != null) web.destroy();
        super.onDestroy();
    }

    protected void send(String name) {
        if (web != null) web.evaluateJavascript("window.T&&T.event('" + name + "')", null);
    }

    // Clipboard magic: the screen checks for a new copy once Ticker has focus (Android only allows it then).
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus && !isLock()) send("focus");
    }

    // ---- Private apps: fingerprint, face or the phone's PIN ------------------------------

    /** Asks for your fingerprint (or PIN), then tells the page "auth:ok", "auth:fail", or "auth:none" when the phone has no screen lock. */
    private void authenticate() {
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isDeviceSecure()) { send("auth:none"); return; }
        if (Build.VERSION.SDK_INT >= 28) {
            BiometricPrompt.Builder b = new BiometricPrompt.Builder(this)
                .setTitle("Private apps")
                .setSubtitle("Unlock to see your hidden apps");
            if (Build.VERSION.SDK_INT >= 30) {
                b.setAllowedAuthenticators(BiometricManager.Authenticators.BIOMETRIC_WEAK | BiometricManager.Authenticators.DEVICE_CREDENTIAL);
            } else if (Build.VERSION.SDK_INT >= 29) {
                b.setDeviceCredentialAllowed(true);
            } else {
                b.setNegativeButton("Use PIN", getMainExecutor(), (d, w) -> credentialFallback(km));
            }
            if (authCancel != null) authCancel.cancel();
            authCancel = new CancellationSignal();
            try {
                b.build().authenticate(authCancel, getMainExecutor(), new BiometricPrompt.AuthenticationCallback() {
                    @Override
                    public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult r) {
                        send("auth:ok");
                    }

                    @Override
                    public void onAuthenticationError(int code, CharSequence msg) {
                        if (Build.VERSION.SDK_INT < 29 && code != BiometricPrompt.BIOMETRIC_ERROR_USER_CANCELED && code != BiometricPrompt.BIOMETRIC_ERROR_CANCELED) {
                            credentialFallback(km);
                        } else {
                            send("auth:fail");
                        }
                    }
                });
            } catch (Exception e) {
                credentialFallback(km);
            }
        } else {
            credentialFallback(km);
        }
    }

    @SuppressWarnings("deprecation")
    private void credentialFallback(KeyguardManager km) {
        Intent i = km.createConfirmDeviceCredentialIntent("Private apps", "Unlock to see your hidden apps");
        if (i == null) { send("auth:none"); return; }
        try {
            startActivityForResult(i, REQ_AUTH);
        } catch (Exception e) {
            send("auth:fail");
        }
    }

    // ---- the lock screen ------------------------------------------------------------

    /** Asks Android to unlock (fingerprint, face or PIN), then does what was asked: open the camera, timers or a notification. */
    protected void requestUnlock(final String then) {
        KeyguardManager km = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isKeyguardLocked()) {
            afterUnlock(then);
            return;
        }
        km.requestDismissKeyguard(this, new KeyguardManager.KeyguardDismissCallback() {
            @Override
            public void onDismissSucceeded() {
                afterUnlock(then);
            }

            @Override
            public void onDismissCancelled() {
                send("lockstay");
            }

            @Override
            public void onDismissError() {
                send("lockstay");
            }
        });
    }

    protected void afterUnlock(String then) {
        try {
            if ("timer".equals(then)) {
                startActivity(new Intent(AlarmClock.ACTION_SHOW_TIMERS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if ("camera".equals(then)) {
                startActivity(new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            } else if (then != null && then.startsWith("notif:")) {
                openNotifKey(then.substring(6));
            }
        } catch (Exception e) {
            // nothing to open
        }
        if (isLock()) finish();
    }

    private void openNotifKey(String key) {
        StatusBarNotification s = NotifCounter.find(key);
        if (s == null) return;
        Notification n = s.getNotification();
        if (sendPending(n.contentIntent)) {
            if ((n.flags & Notification.FLAG_AUTO_CANCEL) != 0) NotifCounter.dismiss(key);
            return;
        }
        Intent li = getPackageManager().getLaunchIntentForPackage(s.getPackageName());
        if (li != null) startActivity(li.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
    }

    private static volatile boolean torchLit = false;
    private static boolean torchWatched = false;
    private static final CameraManager.TorchCallback TORCH = new CameraManager.TorchCallback() {
        @Override
        public void onTorchModeChanged(String id, boolean on) {
            torchLit = on;
        }
    };

    private CameraManager cameras() {
        CameraManager cm = (CameraManager) getApplicationContext().getSystemService(Context.CAMERA_SERVICE);
        if (cm != null) {
            synchronized (MainActivity.class) {
                if (!torchWatched) {
                    torchWatched = true;
                    cm.registerTorchCallback(TORCH, new Handler(Looper.getMainLooper()));
                }
            }
        }
        return cm;
    }

    private boolean toggleTorch() {
        try {
            CameraManager cm = cameras();
            if (cm == null) return false;
            for (String id : cm.getCameraIdList()) {
                CameraCharacteristics ch = cm.getCameraCharacteristics(id);
                Boolean flash = ch.get(CameraCharacteristics.FLASH_INFO_AVAILABLE);
                Integer facing = ch.get(CameraCharacteristics.LENS_FACING);
                if (Boolean.TRUE.equals(flash) && (facing == null || facing == CameraCharacteristics.LENS_FACING_BACK)) {
                    boolean on = !torchLit;
                    cm.setTorchMode(id, on);
                    torchLit = on;
                    return on;
                }
            }
        } catch (Exception e) {
            // no flashlight
        }
        return torchLit;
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
            if (seg.size() == 3 && "mono".equals(seg.get(0))) {
                String cls = seg.get(2);
                if (cls.endsWith(".png")) cls = cls.substring(0, cls.length() - 4);
                int color = 0xFFFFFFFF;
                String hex = u.getQueryParameter("c");
                if (hex != null && hex.matches("[0-9a-fA-F]{6}")) color = 0xFF000000 | Integer.parseInt(hex, 16);
                byte[] png = mono(seg.get(1), cls, color);
                if (png == null) return notFound();
                return new WebResourceResponse("image/png", null, new ByteArrayInputStream(png));
            }
            if (seg.size() == 2 && "memory".equals(seg.get(0))) {
                String id = seg.get(1).replace(".jpg", "");
                if (!id.matches("[0-9]{1,19}")) return notFound();
                byte[] jpg = memoryJpg(Long.parseLong(id));
                if (jpg == null) return notFound();
                return new WebResourceResponse("image/jpeg", null, new ByteArrayInputStream(jpg));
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

    // The app's own one-color icon (the layer Android uses for themed icons), drawn in one color.
    // Null when the app has none, or before Android 13.
    private byte[] mono(String pkg, String cls, int color) {
        if (Build.VERSION.SDK_INT < 33) return null;
        String k = "m:" + pkg + "/" + cls + "#" + color;
        byte[] hit = icons.get(k);
        if (hit != null) return hit.length == 0 ? null : hit;
        byte[] out = null;
        try {
            Drawable d = rawIcon(pkg, cls);
            if (d instanceof AdaptiveIconDrawable) {
                Drawable m = ((AdaptiveIconDrawable) d).getMonochrome();
                if (m != null) {
                    int size = 108;
                    int pad = size / 4;   // the layer is half again as big as the part that shows
                    Bitmap b = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
                    Canvas c = new Canvas(b);
                    m = m.mutate();
                    m.setBounds(-pad, -pad, size + pad, size + pad);
                    m.setColorFilter(new PorterDuffColorFilter(color, PorterDuff.Mode.SRC_IN));
                    m.draw(c);
                    out = toPng(b);
                    b.recycle();
                }
            }
        } catch (Exception e) {
            out = null;
        }
        icons.put(k, out == null ? new byte[0] : out);
        return out;
    }

    // The icon straight from the app's own files, before the phone adds its frame or theme.
    private Drawable rawIcon(String pkg, String cls) {
        PackageManager pm = getPackageManager();
        try {
            ActivityInfo ai = pm.getActivityInfo(new ComponentName(pkg, cls), 0);
            int res = ai.getIconResource();
            if (res != 0) return pm.getResourcesForApplication(ai.applicationInfo).getDrawableForDensity(res, DisplayMetrics.DENSITY_XXXHIGH, null);
        } catch (Exception e) {
            // fall back to the app's icon
        }
        try {
            ApplicationInfo ai = pm.getApplicationInfo(pkg, 0);
            if (ai.icon != 0) return pm.getResourcesForApplication(ai).getDrawableForDensity(ai.icon, DisplayMetrics.DENSITY_XXXHIGH, null);
        } catch (Exception e) {
            // no icon
        }
        return null;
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

    /** The app grows out of the spot you tapped (x, y, w, h are pixels inside the screen view). */
    private ActivityOptions growFrom(int x, int y, int w, int h) {
        if (web == null || w <= 0 || h <= 0) return null;
        try {
            return ActivityOptions.makeScaleUpAnimation(web, x, y, w, h);
        } catch (Exception e) {
            return null;
        }
    }

    private Rect onScreen(int x, int y, int w, int h) {
        int[] at = new int[2];
        if (web != null) web.getLocationOnScreen(at);
        return new Rect(at[0] + x, at[1] + y, at[0] + x + w, at[1] + y + h);
    }

    private boolean startFrom(Intent i, int x, int y, int w, int h) {
        try {
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            if (w > 0 && h > 0) i.setSourceBounds(onScreen(x, y, w, h));
            ActivityOptions o = growFrom(x, y, w, h);
            if (o != null) startActivity(i, o.toBundle());
            else startActivity(i);
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    /** Opens what a notification or music player points at. Ticker is on screen, so it may start other apps. */
    private boolean sendPending(PendingIntent pi) {
        return sendPending(pi, 0, 0, 0, 0);
    }

    private boolean sendPending(PendingIntent pi, int x, int y, int w, int h) {
        if (pi == null) return false;
        try {
            ActivityOptions o = growFrom(x, y, w, h);
            if (o == null && Build.VERSION.SDK_INT >= 34) o = ActivityOptions.makeBasic();
            if (o != null && Build.VERSION.SDK_INT >= 34) {
                o.setPendingIntentBackgroundActivityStartMode(ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED);
            }
            if (o != null) pi.send(this, 0, null, null, null, null, o.toBundle());
            else pi.send();
            return true;
        } catch (Exception e) {
            return false;
        }
    }

    // ---- double-tap to lock ---------------------------------------------------------------

    private boolean lockOn() {
        if (LockService.instance != null) return true;
        try {
            String on = Settings.Secure.getString(getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
            String me = new ComponentName(this, LockService.class).flattenToString();
            return on != null && on.toLowerCase(Locale.ROOT).contains(me.toLowerCase(Locale.ROOT));
        } catch (Exception e) {
            return false;
        }
    }

    // ---- permissions for the extra boxes --------------------------------------------------

    private boolean granted(String perm) {
        return checkSelfPermission(perm) == PackageManager.PERMISSION_GRANTED;
    }

    private String permFor(String kind) {
        if ("calendar".equals(kind)) return Manifest.permission.READ_CALENDAR;
        if ("location".equals(kind)) return Manifest.permission.ACCESS_COARSE_LOCATION;
        if ("activity".equals(kind)) return Build.VERSION.SDK_INT >= 29 ? Manifest.permission.ACTIVITY_RECOGNITION : null;
        if ("mic".equals(kind)) return Manifest.permission.RECORD_AUDIO;
        if ("photos".equals(kind)) return Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE;
        return null;
    }

    private boolean stepsAllowed() {
        return Build.VERSION.SDK_INT < 29 || granted(Manifest.permission.ACTIVITY_RECOGNITION);
    }

    // ---- next calendar event ---------------------------------------------------------------

    private String nextEventJson() {
        JSONObject best = null;
        JSONObject allDay = null;
        if (!granted(Manifest.permission.READ_CALENDAR)) return "{}";
        long now = System.currentTimeMillis();
        Uri.Builder b = CalendarContract.Instances.CONTENT_URI.buildUpon();
        ContentUris.appendId(b, now - 86400000L);
        ContentUris.appendId(b, now + 7 * 86400000L);
        String[] cols = {
            CalendarContract.Instances.EVENT_ID,
            CalendarContract.Instances.TITLE,
            CalendarContract.Instances.BEGIN,
            CalendarContract.Instances.END,
            CalendarContract.Instances.ALL_DAY,
            CalendarContract.Instances.STATUS,
            CalendarContract.Instances.SELF_ATTENDEE_STATUS
        };
        String where = CalendarContract.Instances.VISIBLE + "=1";
        Calendar today = Calendar.getInstance();
        int todayKey = today.get(Calendar.YEAR) * 10000 + today.get(Calendar.MONTH) * 100 + today.get(Calendar.DAY_OF_MONTH);
        java.util.TimeZone utc = java.util.TimeZone.getTimeZone("UTC");
        try (Cursor c = getContentResolver().query(b.build(), cols, where, null, CalendarContract.Instances.BEGIN + " ASC")) {
            while (c != null && c.moveToNext()) {
                if (c.getInt(5) == CalendarContract.Instances.STATUS_CANCELED) continue;
                if (c.getInt(6) == CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED) continue;
                long begin = c.getLong(2);
                long end = c.getLong(3);
                boolean all = c.getInt(4) == 1;
                if (all) {
                    // All-day events are stored at midnight UTC; compare by calendar day instead.
                    Calendar e = Calendar.getInstance(utc);
                    e.setTimeInMillis(end - 1);
                    int endKey = e.get(Calendar.YEAR) * 10000 + e.get(Calendar.MONTH) * 100 + e.get(Calendar.DAY_OF_MONTH);
                    if (endKey < todayKey || allDay != null) continue;
                } else if (end <= now) continue;
                JSONObject o = new JSONObject();
                o.put("id", c.getLong(0));
                o.put("title", c.getString(1) == null ? "" : c.getString(1));
                o.put("begin", begin);
                o.put("end", end);
                o.put("allDay", all);
                if (all) allDay = o;
                else {
                    best = o;
                    break;
                }
            }
        } catch (Exception e) {
            return "{}";
        }
        JSONObject pick = best != null ? best : allDay;
        return pick == null ? "{}" : pick.toString();
    }

    // ---- weather (open-meteo.com, no account needed) ----------------------------------------

    private void fetchWeather() {
        if (weatherBusy || !granted(Manifest.permission.ACCESS_COARSE_LOCATION)) return;
        weatherBusy = true;
        LocationManager lm = (LocationManager) getSystemService(Context.LOCATION_SERVICE);
        Location best = null;
        if (lm != null) {
            for (String pr : new String[] { LocationManager.NETWORK_PROVIDER, LocationManager.PASSIVE_PROVIDER, LocationManager.GPS_PROVIDER }) {
                try {
                    Location l = lm.getLastKnownLocation(pr);
                    if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
                } catch (Exception e) {
                    // that source is off
                }
            }
        }
        if (best != null && System.currentTimeMillis() - best.getTime() < 3 * 3600000L) {
            final Location at = best;
            new Thread(() -> weatherFor(at)).start();
            return;
        }
        if (lm != null && Build.VERSION.SDK_INT >= 30) {
            final Location fallback = best;
            try {
                lm.getCurrentLocation(LocationManager.NETWORK_PROVIDER, null, getMainExecutor(), (l) -> {
                    Location use = l != null ? l : fallback;
                    if (use == null) {
                        weatherBusy = false;
                        return;
                    }
                    new Thread(() -> weatherFor(use)).start();
                });
                return;
            } catch (Exception e) {
                // fall through to the last known spot
            }
        }
        if (best != null) {
            final Location at = best;
            new Thread(() -> weatherFor(at)).start();
        } else {
            weatherBusy = false;
        }
    }

    private void weatherFor(Location l) {
        HttpURLConnection con = null;
        try {
            String country = Locale.getDefault().getCountry();
            boolean f = "US".equals(country) || "LR".equals(country) || "MM".equals(country);
            String q = String.format(Locale.ROOT,
                "https://api.open-meteo.com/v1/forecast?latitude=%.2f&longitude=%.2f&current=temperature_2m,weather_code"
                    + "&daily=temperature_2m_max,temperature_2m_min,sunrise,sunset&forecast_days=1&timezone=auto%s",
                l.getLatitude(), l.getLongitude(), f ? "&temperature_unit=fahrenheit" : "");
            con = (HttpURLConnection) new URL(q).openConnection();
            con.setConnectTimeout(8000);
            con.setReadTimeout(8000);
            if (con.getResponseCode() != 200) return;
            ByteArrayOutputStream buf = new ByteArrayOutputStream();
            try (InputStream in = con.getInputStream()) {
                byte[] chunk = new byte[8192];
                int n;
                while ((n = in.read(chunk)) > 0 && buf.size() < 65536) buf.write(chunk, 0, n);
            }
            JSONObject r = new JSONObject(buf.toString("UTF-8"));
            JSONObject cur = r.getJSONObject("current");
            JSONObject day = r.getJSONObject("daily");
            JSONObject o = new JSONObject();
            o.put("temp", Math.round(cur.getDouble("temperature_2m")));
            o.put("code", cur.getInt("weather_code"));
            o.put("hi", Math.round(day.getJSONArray("temperature_2m_max").getDouble(0)));
            o.put("lo", Math.round(day.getJSONArray("temperature_2m_min").getDouble(0)));
            o.put("unit", f ? "F" : "C");
            try {
                int off = r.optInt("utc_offset_seconds", 0);
                o.put("rise", localIso(day.getJSONArray("sunrise").getString(0), off));
                o.put("set", localIso(day.getJSONArray("sunset").getString(0), off));
            } catch (Exception e) {
                // no sun times: the screen uses a typical day
            }
            weatherJson = o.toString();
            weatherAt = System.currentTimeMillis();
            runOnUiThread(() -> send("weather"));
        } catch (Exception e) {
            // try again next time the screen asks
        } finally {
            if (con != null) con.disconnect();
            weatherBusy = false;
        }
    }

    /** "2026-12-13T16:52" at a UTC offset, as a time in milliseconds. */
    private static long localIso(String s, int offsetSeconds) throws Exception {
        SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm", Locale.US);
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.parse(s).getTime() - offsetSeconds * 1000L;
    }

    // ---- the wheel pulses to music: the beat of what the phone is playing ------------------------
    // Android's Visualizer reads the phone's own sound output (it needs the microphone permission,
    // but it never listens to the microphone). Only the low notes are used, as one number from 0 to 1.

    private void startPulse() {
        if (viz != null || isLock() || !granted(Manifest.permission.RECORD_AUDIO)) return;
        try {
            Visualizer v = new Visualizer(0);
            v.setEnabled(false);
            int[] range = Visualizer.getCaptureSizeRange();
            v.setCaptureSize(Math.max(range[0], Math.min(1024, range[1])));
            v.setDataCaptureListener(new Visualizer.OnDataCaptureListener() {
                @Override
                public void onWaveFormDataCapture(Visualizer vz, byte[] wave, int rate) {
                }

                @Override
                public void onFftDataCapture(Visualizer vz, byte[] fft, int rate) {
                    onBeat(fft);
                }
            }, Math.min(Visualizer.getMaxCaptureRate(), 20000), false, true);
            v.setEnabled(true);
            viz = v;
            beatAvg = 0f;
        } catch (Throwable e) {
            viz = null;
            send("pulsefail");
        }
    }

    private void stopPulse() {
        if (viz == null) return;
        try {
            viz.setEnabled(false);
            viz.release();
        } catch (Throwable e) {
            // already gone
        }
        viz = null;
        beatOut = 0f;
        if (web != null) web.evaluateJavascript("window.T&&T.beat&&T.beat(0)", null);
    }

    private void onBeat(byte[] fft) {
        if (fft == null || fft.length < 12) return;
        double e = 0;
        for (int k = 1; k <= 4; k++) e += Math.hypot(fft[2 * k], fft[2 * k + 1]);
        beatAvg = beatAvg <= 0f ? (float) e : beatAvg * 0.92f + (float) e * 0.08f;
        float lv = beatAvg > 1f ? (float) Math.max(0, Math.min(1, (e / beatAvg - 0.85) / 0.9)) : 0f;
        beatOut = Math.max(lv, beatOut * 0.8f);
        final String v = String.format(Locale.US, "%.2f", beatOut);
        runOnUiThread(() -> { if (web != null && viz != null) web.evaluateJavascript("window.T&&T.beat&&T.beat(" + v + ")", null); });
    }

    // ---- on this day: a photo taken on this date in an earlier year -------------------------------

    private boolean photosAllowed() {
        if (Build.VERSION.SDK_INT >= 34 && granted("android.permission.READ_MEDIA_VISUAL_USER_SELECTED")) return true;
        return granted(Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE);
    }

    private String findMemory() {
        Calendar today = Calendar.getInstance();
        long dayKey = today.get(Calendar.YEAR) * 1000L + today.get(Calendar.DAY_OF_YEAR);
        if (dayKey == memoryDay) return memoryJson;
        String out = "{}";
        try {
            List<long[]> found = new ArrayList<>();
            String[] cols = { MediaStore.Images.Media._ID, MediaStore.Images.Media.DATE_TAKEN, MediaStore.Images.Media.BUCKET_DISPLAY_NAME };
            for (int k = 1; k <= 15; k++) {
                Calendar c = Calendar.getInstance();
                c.set(Calendar.HOUR_OF_DAY, 0);
                c.set(Calendar.MINUTE, 0);
                c.set(Calendar.SECOND, 0);
                c.set(Calendar.MILLISECOND, 0);
                c.add(Calendar.YEAR, -k);
                long from = c.getTimeInMillis();
                c.add(Calendar.DAY_OF_MONTH, 1);
                long to = c.getTimeInMillis();
                String where = MediaStore.Images.Media.DATE_TAKEN + ">=? AND " + MediaStore.Images.Media.DATE_TAKEN + "<?";
                try (Cursor cur = getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cols, where,
                        new String[] { String.valueOf(from), String.valueOf(to) }, MediaStore.Images.Media.DATE_TAKEN)) {
                    while (cur != null && cur.moveToNext()) {
                        String bucket = cur.getString(2) == null ? "" : cur.getString(2).toLowerCase(Locale.US);
                        if (bucket.contains("screen") || bucket.contains("download") || bucket.contains("whatsapp") || bucket.contains("sticker")) continue;
                        found.add(new long[] { cur.getLong(0), cur.getLong(1), k });
                    }
                }
            }
            if (!found.isEmpty()) {
                long[] pick = found.get((int) (Math.abs(dayKey * 31L) % found.size()));
                JSONObject o = new JSONObject();
                o.put("id", pick[0]);
                o.put("t", pick[1]);
                o.put("years", pick[2]);
                o.put("count", found.size());
                out = o.toString();
            }
        } catch (Exception e) {
            out = "{}";
        }
        memoryJson = out;
        memoryDay = dayKey;
        return out;
    }

    @SuppressWarnings("deprecation")
    private byte[] memoryJpg(long id) {
        if (!photosAllowed()) return null;
        try {
            Uri uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, id);
            Bitmap b;
            if (Build.VERSION.SDK_INT >= 29) b = getContentResolver().loadThumbnail(uri, new Size(900, 900), null);
            else b = MediaStore.Images.Thumbnails.getThumbnail(getContentResolver(), id, MediaStore.Images.Thumbnails.MINI_KIND, null);
            if (b == null) return null;
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            b.compress(Bitmap.CompressFormat.JPEG, 84, out);
            return out.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }

    // ---- screenshot shelf: the newest screenshot, and share / edit / delete for it ----------------

    /** Screenshots saved after a time (milliseconds), newest first, eight at most: [{id, t}]. */
    private String shotsSince(long since) {
        JSONArray out = new JSONArray();
        if (!photosAllowed()) return "[]";
        String[] cols = { MediaStore.Images.Media._ID, MediaStore.Images.Media.DATE_ADDED };
        // Phones file screenshots differently: by folder name, by path, or only by file name.
        String where = MediaStore.Images.Media.BUCKET_DISPLAY_NAME + " LIKE ? OR " + MediaStore.Images.Media.DISPLAY_NAME + " LIKE ?";
        List<String> args = new ArrayList<>(Arrays.asList("%creenshot%", "%creenshot%"));
        if (Build.VERSION.SDK_INT >= 29) {
            where += " OR " + MediaStore.Images.Media.RELATIVE_PATH + " LIKE ?";
            args.add("%creenshot%");
        }
        where = "(" + where + ") AND " + MediaStore.Images.Media.DATE_ADDED + " > ?";
        args.add(String.valueOf(Math.max(0, since / 1000L)));
        try (Cursor c = getContentResolver().query(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cols,
                where, args.toArray(new String[0]), MediaStore.Images.Media.DATE_ADDED + " DESC")) {
            while (c != null && c.moveToNext() && out.length() < 8) {
                JSONObject o = new JSONObject();
                o.put("id", c.getLong(0));
                o.put("t", c.getLong(1) * 1000L);
                out.put(o);
            }
        } catch (Exception e) {
            // none
        }
        return out.toString();
    }

    private void deleteShots(List<Uri> uris) {
        try {
            if (Build.VERSION.SDK_INT >= 30) {
                PendingIntent pi = MediaStore.createDeleteRequest(getContentResolver(), uris);
                startIntentSenderForResult(pi.getIntentSender(), REQ_SHOTDEL, null, 0, 0, 0);
                return;
            }
            int gone = 0;
            for (Uri u : uris) gone += getContentResolver().delete(u, null, null);
            send(gone > 0 ? "shotgone" : "shotkept");
        } catch (SecurityException e) {
            try {
                if (Build.VERSION.SDK_INT >= 29 && e instanceof RecoverableSecurityException) {
                    startIntentSenderForResult(((RecoverableSecurityException) e).getUserAction().getActionIntent().getIntentSender(), REQ_SHOTDEL, null, 0, 0, 0);
                    return;
                }
            } catch (Exception e2) {
                // fall through
            }
            send("shotkept");
        } catch (Exception e) {
            send("shotkept");
        }
    }

    // ---- your week: screen time and pickups for the last seven days -------------------------------

    private void buildWeek() {
        weekBusy = true;
        new Thread(() -> {
            try {
                UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                long now = System.currentTimeMillis();
                long start = startOfToday() - 6L * 86400000L;
                UsageEvents ev = usm.queryEvents(start, now);
                double[] mins = new double[7];
                int[] unlocks = new int[7];
                int[] wakes = new int[7];
                Map<String, Long> open = new HashMap<>();
                Map<String, Long> total = new HashMap<>();
                UsageEvents.Event e = new UsageEvents.Event();
                String self = getPackageName();
                while (ev.hasNextEvent()) {
                    ev.getNextEvent(e);
                    int t = e.getEventType();
                    long at = e.getTimeStamp();
                    int day = (int) Math.max(0, Math.min(6, (at - start) / 86400000L));
                    if (t == 18) { unlocks[day]++; continue; }       // unlocked
                    if (t == 15) { wakes[day]++; continue; }         // screen came on
                    String p = e.getPackageName();
                    if (p == null || p.equals(self)) continue;
                    String k = p + "/" + e.getClassName();
                    if (t == 1) {
                        open.put(k, at);
                    } else if (t == 2 || t == 23) {
                        Long since = open.remove(k);
                        if (since == null) continue;
                        long d = Math.min(at - since, 4L * 3600000L);
                        total.merge(p, d, Long::sum);
                        mins[(int) Math.max(0, Math.min(6, (since - start) / 86400000L))] += d / 60000.0;
                    }
                }
                int sumUnlocks = 0;
                for (int v : unlocks) sumUnlocks += v;
                JSONArray days = new JSONArray();
                for (int i = 0; i < 7; i++) {
                    JSONObject d = new JSONObject();
                    d.put("t", start + i * 86400000L + 43200000L);
                    d.put("mins", Math.round(mins[i]));
                    d.put("picks", sumUnlocks > 0 ? unlocks[i] : wakes[i]);
                    days.put(d);
                }
                List<Map.Entry<String, Long>> top = new ArrayList<>(total.entrySet());
                top.sort((a, b) -> Long.compare(b.getValue(), a.getValue()));
                JSONArray apps = new JSONArray();
                for (int i = 0; i < top.size() && i < 8; i++) {
                    long m = Math.round(top.get(i).getValue() / 60000.0);
                    if (m < 1) break;
                    apps.put(new JSONArray().put(top.get(i).getKey()).put(m));
                }
                JSONObject o = new JSONObject();
                o.put("days", days);
                o.put("apps", apps);
                weekJson = o.toString();
                weekAt = System.currentTimeMillis();
                runOnUiThread(() -> send("week"));
            } catch (Exception ex) {
                // no usage records
            } finally {
                weekBusy = false;
            }
        }).start();
    }

    // ---- For now: which apps you open at each hour, from the last two weeks ----------------------

    private void buildHourly() {
        hourlyBusy = true;
        new Thread(() -> {
            try {
                UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                long now = System.currentTimeMillis();
                UsageEvents ev = usm.queryEvents(now - 14L * 86400000L, now);
                Map<String, int[]> by = new HashMap<>();
                UsageEvents.Event e = new UsageEvents.Event();
                Calendar cal = Calendar.getInstance();
                String self = getPackageName();
                String last = "";
                long lastAt = 0;
                while (ev.hasNextEvent()) {
                    ev.getNextEvent(e);
                    if (e.getEventType() != 1) continue;                   // came on screen
                    String p = e.getPackageName();
                    long t = e.getTimeStamp();
                    boolean same = p.equals(last) && t - lastAt < 5 * 60000L; // still the same visit
                    last = p;
                    lastAt = t;
                    if (same || p.equals(self) || p.equals("com.android.systemui") || p.contains("launcher")) continue;
                    cal.setTimeInMillis(t);
                    int[] a = by.get(p);
                    if (a == null) { a = new int[24]; by.put(p, a); }
                    a[cal.get(Calendar.HOUR_OF_DAY)]++;
                }
                JSONObject o = new JSONObject();
                for (Map.Entry<String, int[]> m : by.entrySet()) {
                    JSONArray arr = new JSONArray();
                    for (int v : m.getValue()) arr.put(v);
                    o.put(m.getKey(), arr);
                }
                hourlyJson = o.toString();
                hourlyAt = System.currentTimeMillis();
                runOnUiThread(() -> send("hourly"));
            } catch (Exception ex) {
                // no usage records
            } finally {
                hourlyBusy = false;
            }
        }).start();
    }

    // ---- backups into a folder you pick ----------------------------------------------------------

    private Uri backupTree() {
        String t = getSharedPreferences("ticker", MODE_PRIVATE).getString("backupTree", "");
        if (t.isEmpty()) return null;
        Uri u = Uri.parse(t);
        for (UriPermission p : getContentResolver().getPersistedUriPermissions()) {
            if (p.getUri().equals(u) && p.isWritePermission()) return u;
        }
        return null;
    }

    private String treeName(Uri tree) {
        try (Cursor c = getContentResolver().query(DocumentsContract.buildDocumentUriUsingTree(tree, DocumentsContract.getTreeDocumentId(tree)),
                new String[] { DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception e) {
            // no name
        }
        return "your folder";
    }

    /** Writes the backup into the picked folder and keeps the newest seven there. Empty when it can't. */
    private String writeToTree(Uri tree, String name, byte[] bytes) {
        try {
            ContentResolver cr = getContentResolver();
            String root = DocumentsContract.getTreeDocumentId(tree);
            Uri dir = DocumentsContract.buildDocumentUriUsingTree(tree, root);
            Uri file = DocumentsContract.createDocument(cr, dir, "application/json", name);
            if (file == null) return "";
            try (OutputStream o = cr.openOutputStream(file)) {
                if (o == null) return "";
                o.write(bytes);
            }
            List<String[]> found = new ArrayList<>();
            Uri kids = DocumentsContract.buildChildDocumentsUriUsingTree(tree, root);
            try (Cursor c = cr.query(kids, new String[] { DocumentsContract.Document.COLUMN_DOCUMENT_ID, DocumentsContract.Document.COLUMN_DISPLAY_NAME }, null, null, null)) {
                while (c != null && c.moveToNext()) {
                    String n = c.getString(1);
                    if (n != null && n.startsWith("ticker-backup-")) found.add(new String[] { c.getString(0), n });
                }
            }
            found.sort((a, b) -> b[1].compareTo(a[1]));
            for (int i = KEEP_BACKUPS; i < found.size(); i++) {
                try {
                    DocumentsContract.deleteDocument(cr, DocumentsContract.buildDocumentUriUsingTree(tree, found.get(i)[0]));
                } catch (Exception e) {
                    // leave it
                }
            }
            return treeName(tree);
        } catch (Exception e) {
            return "";
        }
    }

    // ---- steps today (the phone's own step counter) ------------------------------------------

    private void startSteps() {
        if (!stepsAllowed()) return;
        try {
            SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            Sensor s = sm == null ? null : sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (s != null) sm.registerListener(stepListener, s, SensorManager.SENSOR_DELAY_NORMAL);
        } catch (Exception e) {
            // no steps on this phone
        }
    }

    private void stopSteps() {
        try {
            SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
            if (sm != null) sm.unregisterListener(stepListener);
        } catch (Exception e) {
            // nothing registered
        }
    }

    /** The counter counts since the phone started, so keep where it stood at the start of each day. */
    private void onSteps(long total) {
        SharedPreferences sp = getSharedPreferences("steps", MODE_PRIVATE);
        String day = new SimpleDateFormat("yyyyMMdd", Locale.ROOT).format(new Date());
        long base = sp.getLong("base", total);
        long last = sp.getLong("last", total);
        if (!day.equals(sp.getString("day", ""))) {
            base = sp.contains("last") && last <= total ? last : total;
        } else if (total < last) {
            base = total - Math.max(0, last - base);
        }
        sp.edit().putString("day", day).putLong("base", base).putLong("last", total).apply();
        int n = (int) Math.max(0, total - base);
        if (n != stepsToday) {
            stepsToday = n;
            long now = SystemClock.elapsedRealtime();
            if (now - stepsSent > 2000) {
                stepsSent = now;
                send("steps");
            }
        }
    }

    // ---- mobile data used --------------------------------------------------------------------

    private String dataUseJson() {
        if (!hasUsage()) return "{}";
        if (System.currentTimeMillis() - dataAt < 60000 && !dataJson.isEmpty()) return dataJson;
        try {
            NetworkStatsManager nsm = (NetworkStatsManager) getSystemService(Context.NETWORK_STATS_SERVICE);
            Calendar c = Calendar.getInstance();
            c.set(Calendar.HOUR_OF_DAY, 0);
            c.set(Calendar.MINUTE, 0);
            c.set(Calendar.SECOND, 0);
            c.set(Calendar.MILLISECOND, 0);
            long day0 = c.getTimeInMillis();
            c.set(Calendar.DAY_OF_MONTH, 1);
            long month0 = c.getTimeInMillis();
            long now = System.currentTimeMillis();
            NetworkStats.Bucket d = nsm.querySummaryForDevice(ConnectivityManager.TYPE_MOBILE, null, day0, now);
            NetworkStats.Bucket m = nsm.querySummaryForDevice(ConnectivityManager.TYPE_MOBILE, null, month0, now);
            JSONObject o = new JSONObject();
            o.put("today", d == null ? 0 : d.getRxBytes() + d.getTxBytes());
            o.put("month", m == null ? 0 : m.getRxBytes() + m.getTxBytes());
            dataJson = o.toString();
            dataAt = now;
            return dataJson;
        } catch (Exception e) {
            return "{}";
        }
    }

    private long newest(String pkg) {
        List<StatusBarNotification> l = NotifCounter.list(pkg);
        return l.isEmpty() ? 0 : l.get(0).getPostTime();
    }

    private JSONArray noteList(String pkg, int max) {
        JSONArray out = new JSONArray();
        String fallback = appLabel(pkg);
        for (StatusBarNotification s : NotifCounter.list(pkg)) {
            if (out.length() >= max) break;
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
        return out;
    }

    /** Android settings pages search can open. Phones differ, so each has backups to try. */
    private void openSettingPage(String key) {
        if ("overlay".equals(key) || "keepawake".equals(key)) {
            String action = "overlay".equals(key) ? Settings.ACTION_MANAGE_OVERLAY_PERMISSION : Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS;
            try {
                startActivity(new Intent(action, Uri.parse("package:" + getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                return;
            } catch (Exception e) {
                key = "overlay".equals(key) ? "apps" : "battery";
            }
        }
        String[] tries;
        switch (key == null ? "" : key) {
            case "wifi": tries = new String[] { Settings.ACTION_WIFI_SETTINGS }; break;
            case "bluetooth": tries = new String[] { Settings.ACTION_BLUETOOTH_SETTINGS }; break;
            case "mobile": tries = new String[] { Settings.ACTION_DATA_ROAMING_SETTINGS, Settings.ACTION_WIRELESS_SETTINGS }; break;
            case "hotspot": tries = new String[] { "cmp:com.android.settings/com.android.settings.TetherSettings", Settings.ACTION_WIRELESS_SETTINGS }; break;
            case "airplane": tries = new String[] { Settings.ACTION_AIRPLANE_MODE_SETTINGS }; break;
            case "datausage": tries = new String[] { "android.settings.DATA_USAGE_SETTINGS", Settings.ACTION_DATA_ROAMING_SETTINGS }; break;
            case "display": tries = new String[] { Settings.ACTION_DISPLAY_SETTINGS }; break;
            case "wallpaper": tries = new String[] { Intent.ACTION_SET_WALLPAPER }; break;
            case "sound": tries = new String[] { Settings.ACTION_SOUND_SETTINGS }; break;
            case "dnd": tries = new String[] { "android.settings.ZEN_MODE_SETTINGS", Settings.ACTION_ZEN_MODE_PRIORITY_SETTINGS, Settings.ACTION_SOUND_SETTINGS }; break;
            case "notifications": tries = new String[] { "android.settings.ALL_APPS_NOTIFICATION_SETTINGS", "android.settings.NOTIFICATION_SETTINGS", Settings.ACTION_APPLICATION_SETTINGS }; break;
            case "apps": tries = new String[] { Settings.ACTION_MANAGE_APPLICATIONS_SETTINGS, Settings.ACTION_APPLICATION_SETTINGS }; break;
            case "defaults": tries = new String[] { Settings.ACTION_MANAGE_DEFAULT_APPS_SETTINGS, Settings.ACTION_HOME_SETTINGS }; break;
            case "battery": tries = new String[] { Intent.ACTION_POWER_USAGE_SUMMARY, Settings.ACTION_BATTERY_SAVER_SETTINGS }; break;
            case "storage": tries = new String[] { Settings.ACTION_INTERNAL_STORAGE_SETTINGS }; break;
            case "location": tries = new String[] { Settings.ACTION_LOCATION_SOURCE_SETTINGS }; break;
            case "security": tries = new String[] { Settings.ACTION_SECURITY_SETTINGS }; break;
            case "privacy": tries = new String[] { Settings.ACTION_PRIVACY_SETTINGS, Settings.ACTION_SECURITY_SETTINGS }; break;
            case "accounts": tries = new String[] { Settings.ACTION_SYNC_SETTINGS }; break;
            case "accessibility": tries = new String[] { Settings.ACTION_ACCESSIBILITY_SETTINGS }; break;
            case "wellbeing": openPage("wellbeing"); return;
            case "keyboard": tries = new String[] { Settings.ACTION_INPUT_METHOD_SETTINGS }; break;
            case "language": tries = new String[] { Settings.ACTION_LOCALE_SETTINGS }; break;
            case "date": tries = new String[] { Settings.ACTION_DATE_SETTINGS }; break;
            case "update": tries = new String[] { "android.settings.SYSTEM_UPDATE_SETTINGS", "cmp:com.wssyncmldm/com.idm.fotaagent.enabler.ui.admin.main.FotaAgentActivity", Settings.ACTION_DEVICE_INFO_SETTINGS }; break;
            case "about": tries = new String[] { Settings.ACTION_DEVICE_INFO_SETTINGS }; break;
            case "developer": tries = new String[] { Settings.ACTION_APPLICATION_DEVELOPMENT_SETTINGS, Settings.ACTION_DEVICE_INFO_SETTINGS }; break;
            case "nfc": tries = new String[] { Settings.ACTION_NFC_SETTINGS, Settings.ACTION_WIRELESS_SETTINGS }; break;
            case "cast": tries = new String[] { Settings.ACTION_CAST_SETTINGS }; break;
            case "vpn": tries = new String[] { Settings.ACTION_VPN_SETTINGS }; break;
            default: tries = new String[0]; break;
        }
        for (String t : tries) {
            Intent i;
            if (t.startsWith("cmp:")) {
                String[] parts = t.substring(4).split("/");
                i = new Intent(Intent.ACTION_MAIN).setComponent(new ComponentName(parts[0], parts[1]));
            } else {
                i = new Intent(t);
            }
            if (tryStart(i)) return;
        }
        start(new Intent(Settings.ACTION_SETTINGS));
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
            case "lock":
                if (Build.VERSION.SDK_INT >= 31) {
                    ok = tryStart(new Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS")
                        .putExtra(Intent.EXTRA_COMPONENT_NAME, new ComponentName(this, LockService.class).flattenToString()));
                }
                if (!ok) ok = tryStart(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS));
                break;
            case "calendar":
                ok = tryStart(Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_CALENDAR));
                break;
            case "data":
                ok = tryStart(new Intent(Settings.ACTION_DATA_USAGE_SETTINGS));
                break;
            case "health": {
                PackageManager pm = getPackageManager();
                for (String p : new String[] { "com.sec.android.app.shealth", "com.google.android.apps.fitness", "com.google.android.apps.healthdata" }) {
                    Intent h = pm.getLaunchIntentForPackage(p);
                    if (h != null && tryStart(h)) return;
                }
                return;
            }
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
        Uri tree = backupTree();
        if (tree != null) {
            String where = writeToTree(tree, name, bytes);
            if (!where.isEmpty()) return where;
        }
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
                    ApplicationInfo ai = r.activityInfo.applicationInfo;
                    if (ai != null) {
                        if (ai.category != ApplicationInfo.CATEGORY_UNDEFINED) o.put("cat", ai.category);
                        if ((ai.flags & ApplicationInfo.FLAG_SYSTEM) != 0) o.put("sys", true);
                    }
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

        /** Opens an app growing out of the spot you tapped. */
        @JavascriptInterface
        public void launchFrom(String p, String c, int x, int y, int w, int h) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_MAIN);
                i.addCategory(Intent.CATEGORY_LAUNCHER);
                i.setComponent(new ComponentName(p, c));
                i.addFlags(Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                if (startFrom(i, x, y, w, h)) return;
                Intent alt = getPackageManager().getLaunchIntentForPackage(p);
                if (alt != null && startFrom(alt, x, y, w, h)) return;
                send("launchfail");
            });
        }

        @JavascriptInterface
        public void lockScreen() {
            runOnUiThread(() -> {
                LockService s = LockService.instance;
                if (s == null || !s.lock()) openPage("lock");
            });
        }

        @JavascriptInterface
        public String nextEvent() {
            return nextEventJson();
        }

        @JavascriptInterface
        public void openEvent(String id) {
            runOnUiThread(() -> {
                try {
                    Uri u = ContentUris.withAppendedId(CalendarContract.Events.CONTENT_URI, Long.parseLong(id));
                    if (!tryStart(new Intent(Intent.ACTION_VIEW, u))) openPage("calendar");
                } catch (Exception e) {
                    openPage("calendar");
                }
            });
        }

        /** Last weather we have; asks for a fresh one every 30 minutes (Ticker gets a 'weather' event when it lands). */
        @JavascriptInterface
        public String weather() {
            if (System.currentTimeMillis() - weatherAt > 30 * 60000L) runOnUiThread(MainActivity.this::fetchWeather);
            return weatherJson.isEmpty() ? "{}" : weatherJson;
        }

        @JavascriptInterface
        public String steps() {
            try {
                JSONObject o = new JSONObject();
                SensorManager sm = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
                if (sm == null || sm.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) == null) o.put("why", "none");
                else if (!stepsAllowed()) o.put("why", "perm");
                else o.put("n", Math.max(0, stepsToday));
                return o.toString();
            } catch (Exception e) {
                return "{}";
            }
        }

        @JavascriptInterface
        public String dataUse() {
            return dataUseJson();
        }

        @JavascriptInterface
        public void askPerm(String kind) {
            String perm = permFor(kind);
            if (perm == null) return;
            runOnUiThread(() -> {
                if (granted(perm)) {
                    send("perm");
                    return;
                }
                SharedPreferences sp = getSharedPreferences("asked", MODE_PRIVATE);
                if (sp.getBoolean(kind, false) && !shouldShowRequestPermissionRationale(perm)) {
                    // Android won't ask again, so open Ticker's app page where it can be turned on.
                    start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + getPackageName())));
                    return;
                }
                sp.edit().putBoolean(kind, true).apply();
                requestPermissions(new String[] { perm }, 31);
            });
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
                o.put("calendar", granted(Manifest.permission.READ_CALENDAR));
                o.put("location", granted(Manifest.permission.ACCESS_COARSE_LOCATION));
                o.put("activity", stepsAllowed());
                o.put("lock", lockOn());
                o.put("mic", granted(Manifest.permission.RECORD_AUDIO));
                o.put("photos", photosAllowed());
                // Android 14's "Select photos": Ticker sees only the ones you picked, so no new screenshots.
                o.put("photosSome", photosAllowed() && !granted(Build.VERSION.SDK_INT >= 33 ? Manifest.permission.READ_MEDIA_IMAGES : Manifest.permission.READ_EXTERNAL_STORAGE));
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
            return noteList(pkg, 20).toString();
        }

        /** Up to three ongoing deliveries, rides, timers or downloads, newest first, for the lock screen's live cards. */
        @JavascriptInterface
        public String live() {
            JSONArray out = new JSONArray();
            for (StatusBarNotification s : NotifCounter.live) {
                if (out.length() >= 3) break;
                try {
                    Notification n = s.getNotification();
                    Bundle x = n.extras;
                    CharSequence title = x == null ? null : x.getCharSequence(Notification.EXTRA_TITLE);
                    CharSequence text = x == null ? null : x.getCharSequence(Notification.EXTRA_TEXT);
                    CharSequence sub = x == null ? null : x.getCharSequence(Notification.EXTRA_SUB_TEXT);
                    JSONObject o = new JSONObject();
                    o.put("k", s.getKey());
                    o.put("p", s.getPackageName());
                    o.put("l", appLabel(s.getPackageName()));
                    o.put("title", clip(title, 80));
                    o.put("text", clip(text, 160));
                    o.put("sub", clip(sub, 60));
                    o.put("t", s.getPostTime());
                    if (x != null) {
                        int max = x.getInt(Notification.EXTRA_PROGRESS_MAX, 0);
                        if (max > 0) o.put("prog", Math.max(0, Math.min(1, x.getInt(Notification.EXTRA_PROGRESS, 0) / (double) max)));
                        if (x.getBoolean(Notification.EXTRA_PROGRESS_INDETERMINATE, false)) o.put("busy", true);
                        if (x.getBoolean(Notification.EXTRA_SHOW_CHRONOMETER, false) && n.when > 0) {
                            o.put("when", n.when);
                            o.put("down", x.getBoolean(Notification.EXTRA_CHRONOMETER_COUNT_DOWN, false));
                        }
                    }
                    out.put(o);
                } catch (Exception e) {
                    // skip this one
                }
            }
            return out.toString();
        }

        /** When the next alarm goes off (ms), or 0. */
        @JavascriptInterface
        public double nextAlarm() {
            try {
                AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                AlarmManager.AlarmClockInfo a = am == null ? null : am.getNextAlarmClock();
                return a == null ? 0 : a.getTriggerTime();
            } catch (Exception e) {
                return 0;
            }
        }

        /** Every waiting notification, grouped by app, the app with the newest one first. */
        @JavascriptInterface
        public String inbox() {
            JSONArray out = new JSONArray();
            List<String> pkgs = new ArrayList<>(NotifCounter.byPkg.keySet());
            pkgs.remove(getPackageName());
            pkgs.sort((a, b) -> Long.compare(newest(b), newest(a)));
            for (String pkg : pkgs) {
                JSONArray items = noteList(pkg, 30);
                if (items.length() == 0) continue;
                try {
                    JSONObject g = new JSONObject();
                    g.put("p", pkg);
                    g.put("l", appLabel(pkg));
                    g.put("items", items);
                    out.put(g);
                } catch (Exception e) {
                    // skip this app
                }
            }
            return out.toString();
        }

        @JavascriptInterface
        public void dismissEvery() {
            for (String pkg : new ArrayList<>(NotifCounter.byPkg.keySet())) NotifCounter.dismissAll(pkg);
        }

        @JavascriptInterface
        public void copy(String text) {
            runOnUiThread(() -> {
                try {
                    ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                    if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("Ticker", text == null ? "" : text));
                } catch (Exception e) {
                    // nothing copied
                }
            });
        }

        @JavascriptInterface
        public void openSetting(String key) {
            runOnUiThread(() -> openSettingPage(key));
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
        public void openNotif(String key, int x, int y, int w, int h) {
            runOnUiThread(() -> {
                StatusBarNotification s = NotifCounter.find(key);
                if (s == null) return;
                Notification n = s.getNotification();
                if (sendPending(n.contentIntent, x, y, w, h)) {
                    if ((n.flags & Notification.FLAG_AUTO_CANCEL) != 0) NotifCounter.dismiss(key);
                    return;
                }
                Intent li = getPackageManager().getLaunchIntentForPackage(s.getPackageName());
                if (li != null) startFrom(li, x, y, w, h);
            });
        }

        /** Turns the Ticker lock screen on or off (the phone side needs to know, to put it up when the screen turns off). */
        @JavascriptInterface
        public void setLock(boolean on) {
            getSharedPreferences("ticker", Context.MODE_PRIVATE).edit().putBoolean("lock", on).apply();
            if (on) LockScreen.arm(MainActivity.this);
        }

        /** What the lock screen still needs: showing over other apps, and not being put to sleep by the battery saver. */
        @JavascriptInterface
        public String lockSetup() {
            JSONObject o = new JSONObject();
            try {
                o.put("overlay", Settings.canDrawOverlays(MainActivity.this));
                PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
                o.put("awake", pm != null && pm.isIgnoringBatteryOptimizations(getPackageName()));
                o.put("on", LockScreen.enabled(MainActivity.this));
                SharedPreferences sp = getSharedPreferences("ticker", MODE_PRIVATE);
                o.put("last", sp.getString("lockLast", ""));
                o.put("lastAt", sp.getLong("lockLastAt", 0));
            } catch (Exception e) {
                // report what we have
            }
            return o.toString();
        }

        /** Shows the lock screen now, to try it. */
        @JavascriptInterface
        public void showLock() {
            runOnUiThread(() -> LockScreen.open(MainActivity.this, true));
        }

        @JavascriptInterface
        public void unlock(String then) {
            runOnUiThread(() -> requestUnlock(then == null ? "" : then));
        }

        @JavascriptInterface
        public boolean torch() {
            return toggleTorch();
        }

        @JavascriptInterface
        public boolean torchOn() {
            cameras();
            return torchLit;
        }

        /** The camera that works while the phone is locked; the full camera asks to unlock first. */
        @JavascriptInterface
        public void lockCamera() {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(MediaStore.INTENT_ACTION_STILL_IMAGE_CAMERA_SECURE).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                } catch (Exception e) {
                    requestUnlock("camera");
                }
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
        public void mediaOpen(int x, int y, int w, int h) {
            runOnUiThread(() -> {
                MediaController c = controller != null ? controller : pickController();
                if (c == null) return;
                if (sendPending(c.getSessionActivity(), x, y, w, h)) return;
                Intent li = getPackageManager().getLaunchIntentForPackage(c.getPackageName());
                if (li != null) startFrom(li, x, y, w, h);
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

        /** People whose name (or number) starts with q, with their phone numbers, for "call mom" and "text mom". */
        @JavascriptInterface
        public String phones(String q) {
            JSONArray out = new JSONArray();
            if (!hasContacts() || q == null || q.trim().isEmpty()) return out.toString();
            String[] cols = {
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME_PRIMARY,
                ContactsContract.CommonDataKinds.Phone.NUMBER,
                ContactsContract.CommonDataKinds.Phone.TYPE,
                ContactsContract.CommonDataKinds.Phone.LABEL
            };
            Uri uri = Uri.withAppendedPath(ContactsContract.CommonDataKinds.Phone.CONTENT_FILTER_URI, Uri.encode(q.trim()));
            HashSet<String> seen = new HashSet<>();
            String order = ContactsContract.CommonDataKinds.Phone.IS_SUPER_PRIMARY + " DESC";
            try (Cursor c = getContentResolver().query(uri, cols, null, null, order)) {
                while (c != null && c.moveToNext() && out.length() < 4) {
                    String num = c.getString(1);
                    if (num == null) continue;
                    String bare = num.replaceAll("[^+0-9]", "");
                    if (bare.isEmpty() || !seen.add(bare)) continue;
                    JSONObject o = new JSONObject();
                    o.put("n", c.getString(0));
                    o.put("num", num);
                    o.put("t", String.valueOf(ContactsContract.CommonDataKinds.Phone.getTypeLabel(getResources(), c.getInt(2), c.getString(3))));
                    out.put(o);
                }
            } catch (Exception e) {
                // no contacts
            }
            return out.toString();
        }

        /** Opens the phone app with the number filled in; you tap call. */
        @JavascriptInterface
        public void dial(String num) {
            runOnUiThread(() -> start(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + Uri.encode(num == null ? "" : num)))));
        }

        /** Opens your texting app with the message written; you tap send. */
        @JavascriptInterface
        public void sms(String num, String body) {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(num == null ? "" : num)));
                if (body != null && !body.isEmpty()) i.putExtra("sms_body", body);
                start(i);
            });
        }

        @JavascriptInterface
        public boolean setTimer(int secs, String label) {
            if (secs < 1 || secs > 86400) return false;
            Intent i = new Intent(AlarmClock.ACTION_SET_TIMER)
                .putExtra(AlarmClock.EXTRA_LENGTH, secs)
                .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            if (label != null && !label.isEmpty()) i.putExtra(AlarmClock.EXTRA_MESSAGE, label);
            return tryStart(i);
        }

        @JavascriptInterface
        public boolean setAlarm(int hour, int minutes, String label) {
            if (hour < 0 || hour > 23 || minutes < 0 || minutes > 59) return false;
            Intent i = new Intent(AlarmClock.ACTION_SET_ALARM)
                .putExtra(AlarmClock.EXTRA_HOUR, hour)
                .putExtra(AlarmClock.EXTRA_MINUTES, minutes)
                .putExtra(AlarmClock.EXTRA_SKIP_UI, true);
            if (label != null && !label.isEmpty()) i.putExtra(AlarmClock.EXTRA_MESSAGE, label);
            return tryStart(i);
        }

        @JavascriptInterface
        public void authenticate() {
            runOnUiThread(() -> MainActivity.this.authenticate());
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

        /** When the clipboard last changed, without reading it (reading shows Android's "pasted" note). 0 if unknown. */
        @JavascriptInterface
        public long clipStamp() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipDescription d = cm == null ? null : cm.getPrimaryClipDescription();
                if (d == null) return 0;
                if (!d.hasMimeType(ClipDescription.MIMETYPE_TEXT_PLAIN) && !d.hasMimeType(ClipDescription.MIMETYPE_TEXT_HTML) && !d.hasMimeType(ClipDescription.MIMETYPE_TEXT_URILIST)) return 0;
                return d.getTimestamp();
            } catch (Exception e) {
                return 0;
            }
        }

        /** The copied text, at most 500 characters. Only asked for after a new copy. */
        @JavascriptInterface
        public String clipText() {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                ClipData c = cm == null ? null : cm.getPrimaryClip();
                if (c == null || c.getItemCount() == 0) return "";
                CharSequence t = c.getItemAt(0).coerceToText(MainActivity.this);
                if (t == null) return "";
                String s = t.toString();
                return s.length() > 500 ? s.substring(0, 500) : s;
            } catch (Exception e) {
                return "";
            }
        }

        /** Opens a web link, a map search (geo:) or a new email (mailto:). Nothing else. */
        @JavascriptInterface
        public void openUri(String u) {
            if (u == null) return;
            Uri uri = Uri.parse(u);
            String sc = uri.getScheme() == null ? "" : uri.getScheme().toLowerCase(Locale.US);
            if (!sc.equals("https") && !sc.equals("http") && !sc.equals("geo") && !sc.equals("mailto")) return;
            runOnUiThread(() -> start(new Intent(sc.equals("mailto") ? Intent.ACTION_SENDTO : Intent.ACTION_VIEW, uri)));
        }

        /** Days since each app was last opened (or installed, if later), for dusty apps. Worked out once an hour. */
        @JavascriptInterface
        public String idle() {
            if (!hasUsage()) return "{}";
            long now = System.currentTimeMillis();
            if (now - idleAt < 3600000L) return idleJson;
            try {
                UsageStatsManager usm = (UsageStatsManager) getSystemService(Context.USAGE_STATS_SERVICE);
                Map<String, UsageStats> used = usm.queryAndAggregateUsageStats(now - 400L * 86400000L, now);
                PackageManager pm = getPackageManager();
                Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                JSONObject o = new JSONObject();
                for (ResolveInfo r : pm.queryIntentActivities(main, 0)) {
                    String p = r.activityInfo.packageName;
                    if (o.has(p)) continue;
                    long last = 0;
                    UsageStats u = used == null ? null : used.get(p);
                    if (u != null) last = u.getLastTimeUsed();
                    try {
                        last = Math.max(last, pm.getPackageInfo(p, 0).firstInstallTime);
                    } catch (Exception e) {
                        // keep what we have
                    }
                    long days = last <= 0 ? 365 : (now - last) / 86400000L;
                    o.put(p, (int) Math.max(0, Math.min(365, days)));
                }
                idleJson = o.toString();
                idleAt = now;
            } catch (Exception e) {
                // no usage records
            }
            return idleJson;
        }

        /** Turns the music beat on while the home screen shows and music plays, off otherwise. */
        @JavascriptInterface
        public void pulse(boolean on) {
            runOnUiThread(() -> { if (on) startPulse(); else stopPulse(); });
        }

        /** A photo from this date in an earlier year: {id, t, years}, or {}. */
        @JavascriptInterface
        public String memory() {
            return photosAllowed() ? findMemory() : "{}";
        }

        @JavascriptInterface
        public void openMemory(String id) {
            if (id == null || !id.matches("[0-9]{1,19}")) return;
            runOnUiThread(() -> {
                Uri uri = ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, Long.parseLong(id));
                start(new Intent(Intent.ACTION_VIEW).setDataAndType(uri, "image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
            });
        }

        /** Screenshots saved after a time: [{id, t}], newest first. */
        @JavascriptInterface
        public String shots(String since) {
            long t = 0;
            try {
                t = Long.parseLong(since);
            } catch (Exception e) {
                t = 0;
            }
            return shotsSince(t);
        }

        /** what: "share", "edit", "view" or "delete" (Android asks before deleting). ids: "12,15,19". */
        @JavascriptInterface
        public void shotDo(String what, String ids) {
            if (ids == null || !ids.matches("[0-9]{1,19}(,[0-9]{1,19}){0,7}") || !photosAllowed()) return;
            final ArrayList<Uri> uris = new ArrayList<>();
            for (String id : ids.split(",")) uris.add(ContentUris.withAppendedId(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, Long.parseLong(id)));
            final Uri first = uris.get(0);
            runOnUiThread(() -> {
                if ("delete".equals(what)) {
                    deleteShots(uris);
                } else if ("edit".equals(what)) {
                    Intent i = new Intent(Intent.ACTION_EDIT).setDataAndType(first, "image/*")
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                    if (!tryStart(i)) start(new Intent(Intent.ACTION_VIEW).setDataAndType(first, "image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                } else if ("share".equals(what)) {
                    Intent i;
                    if (uris.size() == 1) i = new Intent(Intent.ACTION_SEND).putExtra(Intent.EXTRA_STREAM, first);
                    else i = new Intent(Intent.ACTION_SEND_MULTIPLE).putParcelableArrayListExtra(Intent.EXTRA_STREAM, uris);
                    i.setType("image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    ClipData clip = ClipData.newRawUri("Screenshots", first);
                    for (int k = 1; k < uris.size(); k++) clip.addItem(new ClipData.Item(uris.get(k)));
                    i.setClipData(clip);
                    start(Intent.createChooser(i, uris.size() == 1 ? "Share screenshot" : "Share screenshots").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                } else {
                    start(new Intent(Intent.ACTION_VIEW).setDataAndType(first, "image/*").addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
                }
            });
        }

        /** Screen time and pickups for the last seven days, worked out in the background ("week" when ready). */
        @JavascriptInterface
        public String week() {
            if (!hasUsage()) return "{}";
            if (!weekBusy && System.currentTimeMillis() - weekAt > 30 * 60000L) buildWeek();
            return weekJson;
        }

        /** Opens several apps at once (a secret word's apps); the last one ends up in front. json: [[package, class], ...] */
        @JavascriptInterface
        public boolean launchMany(String json) {
            try {
                JSONArray a = new JSONArray(json);
                List<Intent> list = new ArrayList<>();
                for (int k = 0; k < a.length() && k < 4; k++) {
                    JSONArray one = a.getJSONArray(k);
                    Intent i = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
                    i.setComponent(new ComponentName(one.getString(0), one.getString(1)));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
                    if (getPackageManager().resolveActivity(i, 0) != null) list.add(i);
                }
                if (list.isEmpty()) return false;
                runOnUiThread(() -> {
                    try {
                        startActivities(list.toArray(new Intent[0]));
                    } catch (Exception e) {
                        send("launchfail");
                    }
                });
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        @JavascriptInterface
        public String hourly() {
            if (!hasUsage()) return "{}";
            if (!hourlyBusy && System.currentTimeMillis() - hourlyAt > 30 * 60000L) buildHourly();
            return hourlyJson;
        }

        /** The folder you picked for backups, by name, or "" for Downloads. */
        @JavascriptInterface
        public String backupFolder() {
            Uri t = backupTree();
            return t == null ? "" : treeName(t);
        }

        @JavascriptInterface
        public void pickBackupFolder() {
            runOnUiThread(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                try {
                    startActivityForResult(i, REQ_TREE);
                } catch (Exception e) {
                    // no folder picker
                }
            });
        }

        @JavascriptInterface
        public void clearBackupFolder() {
            Uri t = backupTree();
            if (t != null) {
                try {
                    getContentResolver().releasePersistableUriPermission(t, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
                } catch (Exception e) {
                    // already gone
                }
            }
            getSharedPreferences("ticker", MODE_PRIVATE).edit().remove("backupTree").apply();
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
