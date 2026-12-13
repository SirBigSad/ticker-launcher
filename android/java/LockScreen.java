package com.sirbigsad.tickerlauncher;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioManager;
import android.os.Build;

/**
 * Puts the Ticker lock screen up as the screen turns off, so it is already there when the screen turns back on.
 * Armed by whichever part of Ticker is running: the home screen, the notification counter or the lock helper.
 */
final class LockScreen {
    private static boolean armed = false;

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
                if (enabled(ctx)) open(ctx, false);
            }
        };
        IntentFilter f = new IntentFilter(Intent.ACTION_SCREEN_OFF);
        try {
            if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
            else app.registerReceiver(r, f);
            armed = true;
        } catch (Exception e) {
            // try again next time something starts
        }
    }

    static void open(Context c, boolean now) {
        if (!now) {
            // Never cover a phone call (the screen also turns off when the phone is at your ear).
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                int m = am.getMode();
                if (m == AudioManager.MODE_IN_CALL || m == AudioManager.MODE_IN_COMMUNICATION || m == AudioManager.MODE_RINGTONE) return;
            }
        }
        Intent i = new Intent(c, LockActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_ANIMATION | Intent.FLAG_ACTIVITY_EXCLUDE_FROM_RECENTS);
        try {
            c.startActivity(i);
        } catch (Exception e) {
            // Android said no (Ticker isn't allowed to show over other apps yet)
        }
    }
}
