# Ticker Launcher

A dark, trading-app style home screen for Android. Your favorite apps sit in a watchlist that
shows how long you've used each one today, how that compares with your usual (▲/▼ with a 7-day line),
and how many notifications are waiting. Tap a count to read, reply to or clear them right there.
Battery, alarm and screen time boxes sit on top, a music card appears while something plays,
and a dock sits at the bottom. Everything on it can be edited and backed up.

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
| **App usage and trends** | The TODAY and 7D columns and the screen time box |
| **Notifications in the list** | The NEW column, the notifications under each app, and the music card. Ticker shows them on your home screen only; it doesn't save or send them anywhere. |
| **Contacts in search** | Your contacts show up when you search |
| **Double-tap to lock** | Double-tap an empty spot to lock the phone. Turn on "Ticker double-tap to lock" on the Accessibility page that opens. It only locks the screen; it can't read anything. |

The **next event**, **weather** and **steps** boxes ask for their own permission the first time you tap them
(calendar, rough location, physical activity). Weather comes from open-meteo.com using your rough location.
**Mobile data** uses the same App usage access as the TODAY column.

Without them, those spots show a dash.

If Android says a setting is **restricted** (sideloaded apps on Android 13+ and Samsung Auto Blocker):
Settings › Apps › Ticker › ⋮ › **Allow restricted settings**, then try again.

## Using it

- **Tap** an app to open it; it grows out of the spot you tapped. **Long-press** an app for its menu:
  favorites, folders, dock, app info, uninstall.
- **Swipe a favorite right** to see its notifications, **left** to put it in the dock.
- **Folders** sit in your favorites list with a little grid of their apps and their combined time.
  Tap one to open it in place. Turn on **Tap opens (main app)** in a folder's long-press menu to make it a
  *cover folder*: then a tap opens its first app and a **swipe** opens the folder.
- **Box stacks:** a box with dots holds more than one thing. **Swipe it sideways** to flip through them.
- **Tap a green NEW count** to open that app's notifications under it. Tap one to open it, **swipe it left** to clear it,
  type in the reply box to answer (for apps that allow replies), or **Clear all**.
- **TODAY** shows time on screen since midnight. Under it, ▲ green means more than usual by this time of day
  and ▼ red means less, compared with the last 7 days. The little line shows those days plus today.
- While music plays, a **Now playing** card shows up with play/pause and skip. Tap it to open the player.
  **Swipe it left or right** to hide it until the next track (or until music plays again, if it was paused).
- **All / Work / Projects / Personal** filter your favorites.
- **Swipe up** (or tap the blue grid button) for all apps. **Swipe down** for notifications.
  In all apps, **slide your thumb down the A–Z letters** on the right to jump; each letter gives a light tap.
- **Search** finds apps as you type, then Android settings pages, contacts and the web. Enter opens the top app.
  It also answers quick questions. Tap the answer to copy it:
  - **Math:** `12*3.5`, `50 + 10%`, `15% of 80`, `2^10`, `sqrt(16)`
  - **Conversions:** `5 mi to km`, `70f`, `2 cups in ml`, `5'10`, `90 min`. With no "to", it picks the usual other unit.
  - **Settings:** `wifi`, `bluetooth`, `brightness`, `hotspot`, `screen time` open that page. `backup` opens Ticker's own settings.
- **All apps** has group chips at the top: Mine (apps you made), Social, Media, Games, Work, News, Travel, Money,
  Tools and Other. Ticker uses the category each app gives Android, or guesses from its name.
  If an app lands in the wrong group, long-press it › **Group in All apps** to move it.
- **Tap the NEW box** for the **Inbox**: every notification, grouped by app, newest first, with the same group chips.
  Tap one to open it, swipe it left to clear it, reply from the box under an app, **Clear** an app,
  or **Clear all** (tap twice to be sure). Notifications that can't be cleared, like a USB alert, stay.
- **Tap a box** to open what it's about: battery, alarms, the inbox, storage, calendar, health app, data usage.
- The Home button always brings you back to the top and closes anything open.

## Editing

Tap the pencil (or **Edit home screen** in settings). While editing:

- Tap a **box** to choose what it shows, up to 4 per box: battery, next alarm, new notifications, storage,
  screen time, next event, weather, steps, mobile data.
- **New folder** adds an empty folder. A folder's chips take an app out (×), **Add** puts apps in, **Rename** renames it.
  Long-press an app in your favorites to **Move to** a folder or start a **New folder with this app**.
  Long-press an app inside a folder to make it the **main app** (the one a cover folder opens).
- Tap an app's **tag** to move it between Work, Projects and Personal.
- Use the **arrows** to reorder, the red **minus** to remove, and **Add an app** to pick from all your apps.
- Tap a **dock** button to choose a different app for it.
- Pick an **accent color** in settings. **Vibration** can be Off, Light (your phone's own touch feedback)
  or Strong (a firmer buzz, for phones whose touch feedback is very faint or turned down).

Tap **Done** when you're finished. Everything is saved on the phone.

## Backups

Settings › Backup. **Back up now** saves your favorites, groups, boxes, dock and colors to
`Downloads/Ticker`. **Daily backup** (on by default) does it once a day and keeps the last 7.
After reinstalling, tap **Restore** and pick the newest `ticker-backup-….json` file.

## How it is put together

- `src/` is the screen: `index.html`, `style.css`, `app.js`, and `core.js` for the logic that doesn't touch the phone.
- `android/java/MainActivity.java` is the phone side: listing and opening apps, their icons, battery, storage, alarms,
  app usage and 7-day history, notification replies, music controls, vibration, contacts, and backup files.
- `android/java/NotifCounter.java` keeps the waiting notifications per app (in memory only).
- `tests/check.js` checks the logic in `core.js`.

Every push builds the APK with GitHub Actions and posts it under Releases. The Barlow font
(SIL Open Font License) is downloaded and bundled during the build.
The signing key and its password are in this repo, so install only from this repo's Releases page.
