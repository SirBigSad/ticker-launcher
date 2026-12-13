package com.sirbigsad.tickerlauncher;

import android.accessibilityservice.AccessibilityService;
import android.os.Build;
import android.view.accessibility.AccessibilityEvent;

/**
 * Only used to lock the screen when you double-tap an empty spot on Ticker,
 * and to keep the Ticker lock screen ready to show when the screen turns off.
 * It does not read the screen or anything you type (see res/xml/lock_service.xml).
 */
public class LockService extends AccessibilityService {
    static volatile LockService instance;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
        LockScreen.arm(this);
    }

    @Override
    public boolean onUnbind(android.content.Intent intent) {
        instance = null;
        return super.onUnbind(intent);
    }

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
    }

    boolean lock() {
        if (Build.VERSION.SDK_INT < 28) return false;
        return performGlobalAction(GLOBAL_ACTION_LOCK_SCREEN);
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // nothing to watch
    }

    @Override
    public void onInterrupt() {
        // nothing to stop
    }
}
