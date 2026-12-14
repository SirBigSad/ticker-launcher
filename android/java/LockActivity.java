package com.sirbigsad.tickerlauncher;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

/**
 * The Ticker lock screen. It shows over Samsung's lock (src/lock.html) and hands off to your fingerprint,
 * face or PIN to unlock, so the phone is exactly as secure as before. Same phone side as the home screen.
 */
public class LockActivity extends MainActivity {
    private final BroadcastReceiver unlocked = new BroadcastReceiver() {
        @Override
        public void onReceive(Context c, Intent i) {
            // Unlocked some other way (the fingerprint sensor, Smart Lock): get out of the way.
            finish();
        }
    };

    @Override
    protected void onCreate(Bundle state) {
        if (Build.VERSION.SDK_INT >= 27) setShowWhenLocked(true);
        else getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED);
        super.onCreate(state);
        IntentFilter f = new IntentFilter(Intent.ACTION_USER_PRESENT);
        if (Build.VERSION.SDK_INT >= 33) registerReceiver(unlocked, f, Context.RECEIVER_NOT_EXPORTED);
        else registerReceiver(unlocked, f);
    }

    @Override
    protected void onResume() {
        super.onResume();
        LockScreen.resumed = true;
    }

    @Override
    protected void onPause() {
        LockScreen.resumed = false;
        super.onPause();
    }

    @Override
    protected String page() {
        return "lock.html";
    }

    @Override
    protected boolean isLock() {
        return true;
    }

    @Override
    protected void onDestroy() {
        try {
            unregisterReceiver(unlocked);
        } catch (Exception e) {
            // not registered
        }
        super.onDestroy();
    }
}
