# Ticker Launcher

A dark, trading-app style home screen for Android. Your favorite apps sit in a watchlist that
shows how long you've used each one today and how many notifications are waiting, with
battery, alarm and notification boxes on top and a dock at the bottom. Everything on it can be edited.

## Install

1. Open **Releases**, tap `TickerLauncher.apk` in the newest build, and open it to install.
   Updates install over the old version.
2. Press the Home button and pick **Ticker**, then **Always**.
   (Or open Ticker, tap the settings button at the top right, then **Make Ticker your home app**.)

To go back to your old home screen, pick it under Android Settings › Apps › Default apps › Home app.

## Turn on the extras (once)

Tap the settings button at the top right. Each of these opens the right Android page:

| Setting | What it fills in |
|---|---|
| **App usage** | The TODAY column and the screen time box |
| **Notification counts** | The NEW column and the NEW box. Ticker counts notifications; it never reads what they say. |
| **Contacts in search** | Your contacts show up when you search |

Without them, those spots show a dash.

## Using it

- **Tap** an app to open it. **Long-press** an app for its menu: favorites, dock, app info, uninstall.
- **All / Work / Projects / Personal** filter your favorites.
- **Swipe up** (or tap the blue grid button) for all apps. **Swipe down** for notifications.
- **Search** finds apps as you type, then contacts, then the web. Enter opens the top app.
- **Tap a box** to open what it's about: battery, alarms, notifications, storage.
- The Home button always brings you back to the top and closes anything open.

## Editing

Tap the pencil (or **Edit home screen** in settings). While editing:

- Tap a **box** to switch what it shows: battery, next alarm, new notifications, storage, screen time.
- Tap an app's **tag** to move it between Work, Projects and Personal.
- Use the **arrows** to reorder, the red **minus** to remove, and **Add an app** to pick from all your apps.
- Tap a **dock** button to choose a different app for it.
- Pick an **accent color** in settings.

Tap **Done** when you're finished. Everything is saved on the phone.

## How it is put together

- `src/` is the screen: `index.html`, `style.css`, `app.js`, and `core.js` for the logic that doesn't touch the phone.
- `android/java/MainActivity.java` is the phone side: listing and opening apps, their icons, battery, storage, alarms, app usage, contacts.
- `android/java/NotifCounter.java` counts waiting notifications per app.
- `tests/check.js` checks the logic in `core.js`.

Every push builds the APK with GitHub Actions and posts it under Releases. The Barlow font
(SIL Open Font License) is downloaded and bundled during the build.
The signing key and its password are in this repo, so install only from this repo's Releases page.
