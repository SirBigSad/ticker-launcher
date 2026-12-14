package com.sirbigsad.tickerlauncher;

import android.app.KeyguardManager;
import android.app.UiModeManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.Configuration;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;

/**
 * Puts the Ticker lock screen up as the screen turns off, so it is already there when the screen turns back on.
 * Armed by whichever part of Ticker is running: the home screen, the notification counter or the lock helper.
 *
 * When the screen turns on, it checks again: if the lock screen didn't make it (another app, like Android Auto,
 * came to the front, or Android said no), it brings it back.
 */
final class LockScreen {
    private static boolean armed = false;
    /** The Ticker lock screen is on screen right now. */
    static volatile boolean resumed = false;
    private static final Handler main = new Handler(Looper.getMainLooper());

    private LockScreen() {
    }

    static boolean enabled(Context c) {
        return c.getSharedPreferences("ticker", Context.MODE_PRIVATE).getBoolean("lock", false);
    }

    static synchronized void arm(Context c) {
        if (armed) return;
        Context app = c.getApplicationContext();
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override
            public void onReceive(Context ctx, Intent i) {
                if (!enabled(ctx)) return;
                if (Intent.ACTION_SCREEN_OFF.equals(i.getAction())) {
                    open(ctx, false);
                } else {
                    // Screen on: give the lock screen a moment to appear, then make sure it did.
                    main.postDelayed(() -> recheck(ctx), 450);
                }
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        f.addAction(Intent.ACTION_SCREEN_ON);
        try {
            if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
            else app.registerReceiver(r, f);
            armed = true;
        } catch (Exception e) {
            // try again next time something starts
        }
    }

    private static void recheck(Context c) {
        if (resumed || !enabled(c)) return;
        KeyguardManager km = (KeyguardManager) c.getSystemService(Context.KEYGUARD_SERVICE);
        if (km == null || !km.isKeyguardLocked()) return;   // already unlocked (fingerprint, Smart Lock)
        String why = callNow(c);
        if (why != null) { note(c, "Didn’t show: " + why); return; }
        if (start(c)) note(c, "Brought back when the screen turned on, because another app was in front");
    }

    /** Why not to cover the screen right now, or null. Only a real call counts. */
    static String callNow(Context c) {
        AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
        int m = am == null ? AudioManager.MODE_NORMAL : am.getMode();
        // A phone call, ringing, or call screening (the screen also turns off when the phone is at your ear).
        if (m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_RINGTONE || m == 4) return "you were on a phone call";
        // A call in another app (WhatsApp, Meet...): it shows a call notification.
        String p = NotifCounter.callPkg;
        if (p != null && !p.isEmpty()) return "a call was going on (" + p + ")";
        // Without notification access there's no way to tell a calling app from Android Auto: play it safe.
        if (m == AudioManager.MODE_IN_COMMUNICATION && !NotifCounter.connected) return "a calling app seems busy";
        return null;
    }

    static void open(Context c, boolean now) {
        if (!now) {
            String why = callNow(c);
            if (why != null) { note(c, "Didn’t show: " + why); return; }
        }
        note(c, start(c) ? "Showed when the screen turned off" : "Android didn’t let it open. Check “Display over other apps”");
    }

    private static boolean start(Context c) {
        Intent i = new Intent(c, LockActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        try {
            c.startActivity(i);
            return true;
        } catch (Exception e) {
            return false;   // Android said no (Ticker isn't allowed to show over other apps yet)
        }
    }

    static boolean carMode(Context c) {
        try {
            UiModeManager u = (UiModeManager) c.getSystemService(Context.UI_MODE_SERVICE);
            return u != null && u.getCurrentModeType() == Configuration.UI_MODE_TYPE_CAR;
        } catch (Exception e) {
            return false;
        }
    }

    /** What happened last time, for Lock screen settings: so a problem in the car can be told apart from one at home. */
    private static void note(Context c, String what) {
        c.getSharedPreferences("ticker", Context.MODE_PRIVATE).edit()
            .putString("lockLast", what + (carMode(c) ? ". Android Auto was on" : ""))
            .putLong("lockLastAt", System.currentTimeMillis())
            .apply();
    }
}
