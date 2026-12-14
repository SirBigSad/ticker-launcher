# Ticker Launcher (Orbit)

A one-handed home screen for Android. Your apps sit on a wheel under your right thumb: the dock on the
inner ring, your pinned apps and folders on the outer ring, and groups (Pinned, Mine, Social, Media…) on
the edge. A big clock, a music card you can swipe away, and an inbox for every notification sit above it.
The colors change with the month. Everything on it can be edited and backed up.

## Install

1. Open **Releases**, tap `TickerLauncher.apk` in the newest build, and open it to install.
   Updates install over the old version.
2. Press the Home button and pick **Ticker**, then **Always**.
   (Or open Ticker, tap the gear at the top right, then **Make Ticker your home app**.)

To go back to your old home screen, pick it under Android Settings › Apps › Default apps › Home app.

## Turn on the extras (once)

Tap the gear at the top right. Each of these opens the right Android page:

| Setting | What it does |
|---|---|
| **Notifications** | The inbox, the counts on the wheel, and the music card. Ticker shows them on your home screen only; it doesn't save or send them anywhere. |
| **App usage** | Puts your most used apps first when you pick a group on the edge |
| **Contacts in search** | Your contacts show up when you search |
| **Double-tap to lock** | Double-tap an empty spot to lock the phone. Turn on "Ticker double-tap to lock" on the Accessibility page that opens. It only locks the screen; it can't read anything. |

If Android says a setting is **restricted** (sideloaded apps on Android 13+ and Samsung Auto Blocker):
Settings › Apps › Ticker › ⋮ › **Allow restricted settings**, then try again.

## Using it

- **The wheel.** Tap an app to open it; it grows out of the spot you tapped. **Spin** the outer ring with your
  thumb to see more. Tap a **group on the edge** to fill the ring with that group's apps, most used first.
- **Folders** are one bubble on the ring. Tap one to open it on the ring; **‹ Back** closes it.
  A folder can open its main app instead (hold it › *Tap: main*); then hold it and pick *Open* to see the rest.
- **Hold an app** for actions: keep your finger down and slide to one, then let go (or let go and tap one).
  Pin or unpin, put it in the dock, move it to a folder, change its group, jump to its notifications, or **Edit**.
- **Edit** (hold an app › Edit) is where you **rename** it, **change its icon** (pick any drawing, or the app's own icon),
  turn on the **mindful pause** for it, **hide** it, see app info or uninstall. A renamed app is still found by its real name.
- **For now** (on the edge, after Pinned) fills the ring with the apps you usually open around this time of day.
  It learns from Android's record of the last two weeks (with App usage on) and from what you open in Ticker.
  Don't want it? **+ Edge groups** takes it off.
- **Draw to open:** draw a shape on an empty part of the home screen (a Z, a loop, a check mark) to open its app.
  Give an app a shape in Edit › **Draw to open**: draw it once on the pad and save. It works at any size and in either
  direction. Straight swipes up and down still open All apps and the Inbox, so shapes can't be a straight up-down line.
- **Notification moons:** new notifications orbit their app on the wheel as little moons (up to 5, then +more).
  The longer the oldest one waits, the faster they go. Gear › Notification moons switches back to number badges.
- **Clipboard magic:** copy a tracking number (UPS, FedEx, USPS, Amazon), a link, an email address, a phone number or
  a street address, then go home: a card offers **Track**, **Open**, **Email**, **Call/Text** or **Go**. Android shows
  its own "pasted from your clipboard" note when Ticker reads a new copy. Gear › Clipboard magic turns it off.
- **Dusty apps:** apps you haven't opened in a month gather dust, two months more dust, three months cobwebs.
  Opening one clears it. Gear › **Dusty apps** lists them with **Hide** and **Uninstall** (needs App usage).
- **Your pet** sits on top of the wheel (Gear › **Your pet** to name it, set a daily screen-time goal, or hide it).
  It's happy on light days, tired past your goal, grumpy after an hour of social, video or games, proud when you tap
  **Not now** on a mindful pause, and asleep after 11 PM. Tap it and it talks. Every day under your goal is a good day:
  3 good days make it a Wisp, 10 a Glow, 25 a Star. It wears a hat in December and on your birthday, and dances to music.
  It needs App usage to see your screen time.
- **Music pulse:** while music plays, the wheel's icons and the search button pulse to the beat (Gear › Music pulse).
  Android calls the permission "microphone", but Ticker only reads the sound the phone itself is playing.
- **On this day:** with photo access, a photo taken on this date in an earlier year fades in behind the clock,
  with a "3 years ago today" tag; tap the tag to open the photo. Screenshots and downloads are skipped. Gear › On this day.
- **Pip reads your notifications:** a white dot on your pet means there's news. Tap it for one line on what you
  missed ("3 from Mom, a package shipped, the other 2 can wait"). It only tells you about each notification once.
- **Screenshot shelf:** take a screenshot, go home, and it's waiting on a card with **Share**, **Edit** and **Delete**
  (Android asks before deleting). Take more and they line up on the shelf, newest first (up to 8, for 30 minutes).
  Tap the ones you want, then **Share** or **Delete** does them all at once; **Edit** works with one picked.
  Tapping the only picked one opens it. **✕** clears the shelf. Needs photo access. Gear › Screenshot shelf.
- **Your week:** every Sunday a card opens a recap you tap through: total screen time, top apps, pickups, your best
  day, and how many days stayed under your goal. Gear › **Your week** shows it any time. Needs App usage.
- **Power surge:** plug in and sparks fly into the wheel; while charging, an arc around the wheel shows the battery.
  At 15% or less the glow dims and flickers. Gear › Power surge.
- **Secret words:** Gear › **Secret words**. Give a word something to do (open up to 4 apps, throw confetti, lock the
  phone, or the flashlight), then type it in search and press Enter. `party` and `bye` come ready-made.
- **Swipe up** for All apps. Turn the **dial** on the right (tap or drag it) to show one group, or type to search.
- **Swipe down** (or tap the "new" line under the clock) for the **Inbox**: every notification, grouped by app.
  Tap a bubble at the top to see one app. Tap a card to open it, swipe it left to clear it, tap a quick reply
  (On my way, Yes, Call you) or type one, **Clear** an app, or **Clear all** (tap twice to be sure).
- **The orange button** searches. Results sit right above the keyboard. It also answers quick questions;
  tap **Copy** to copy the answer:
  - **Math:** `12*3.5`, `50 + 10%`, `15% of 80`, `2^10`, `sqrt(16)`
  - **Conversions:** `5 mi to km`, `70f`, `2 cups in ml`, `5'10`, `90 min`
  - **Settings:** `wifi`, `bluetooth`, `brightness`, `hotspot` open that page. `backup` opens Ticker's own settings.
  - **Do things** (press Enter or tap the top row): `timer 10`, `5 min timer`, `alarm 6:30am`, `alarm 7pm`
    set them in your Clock app. `call mom` opens the phone app with her number ready; `text mom running late`
    opens your texting app with the message written. You still tap call or send. A number works too: `call 555 1234`.
  - **Notifications:** words from your notifications (a name, "shipped") show the match; tap it to open it.
  - **Typos are OK:** `spotfy`, `yuotube` and `chorme` still find the app.
  Your recent searches show at the top; tap one to run it again.
- **Music card:** play/pause and skip. **Swipe it left or right** to hide it until the next song
  (or until music plays again, if it was paused).
- The Home button always brings you back and closes anything open.

## Editing the wheel

Gear › **Edit the wheel**:

- **Drag** an app from the strip at the top onto the ring (the strip shows your most used apps first;
  **All apps** has the rest). Drag an app around the ring to move it.
- **Drop an app on another** to make a folder, then name it. Drop one on a folder to add it.
- **Drag one off the wheel** (or onto the trash in the middle, or tap its **−**) to take it off.
  Taking a folder off puts its apps back on the ring.
- Drop an app on a **dock** spot to put it there.
- **+ Edge groups** picks up to 3 groups to sit on the edge after Pinned.

## Colors

Gear › **Colors**. With **Change with the month** on, the colors switch on the 1st:
January Frost, February Valentine, March Clover, April Showers, May Blossom, June Sunshine, July Fireworks,
August Lake, September Harvest, October Pumpkin, November Ember, December Evergreen. Tap a month to preview it.
Turn the switch off and tap a month to keep it all year. **Seasonal pattern** turns the faint shapes behind the clock on or off.

**Living theme** (same sheet), each with its own switch:

- **Holidays and your birthday:** the shapes behind the clock change for New Year's, Valentine's Day, St. Patrick's Day,
  Easter, Mother's and Father's Day, the Fourth of July, Halloween, Thanksgiving and Christmas, and the top line says so.
  Set **Your birthday** for confetti and a hello that day. Big days get confetti once.
- **Rain and snow** fall behind the clock when it's raining or snowing where you are (needs location for the weather).
- **Evening glow:** after sunset everything gets a little warmer and dimmer, and it fades back after sunrise.
- **Depth effect:** the pattern, weather and clock drift a little as you tilt the phone, so the screen feels layered.

## App icons

Gear › **App icons**: **Glow Pro** (the default) or **Original**. Glow Pro draws every app as one line drawing
on a dark disc, in the month's colors, lit from the search button. Each app on the list in `src/glyphs.js` has a drawing
made for what it does (no brand logos). Apps not on the list show their own one-color icon if they have one
(Android 13 and up), otherwise a drawing guessed from their name or kind, otherwise their first letter.
To give a new app its own drawing, add its name to `MAP` in `src/glyphs.js`.

## Hidden apps (Private)

Hold an app › Edit › **Hide app**. It leaves All apps, search, the wheel and the dock, and moves to
**Private**, the last group on the All apps dial (only there once something is hidden). Private opens with your
fingerprint, face or the phone's PIN, and locks again when you leave All apps. Tap **Unhide** to bring an app back.
Gear › **Hidden apps** opens it too. If the phone has no screen lock, Private opens without one.

## Mindful pause

Pick apps you'd like to open less (Gear › **Mindful pause**, or hold an app › Edit). When you open one, Ticker shows
a slow breathing circle and how many times you've opened it today. **Not now** (or Back) closes it; **Open** unlocks
after the pause you chose (3, 5 or 10 seconds). **Add social, video and games** picks those groups in one tap.

## Lock screen

Gear › **Lock screen**. Ticker's lock screen shows over Samsung's lock: the clock in the month's colors, your
notifications grouped by app (tap one to read it and quick-reply without unlocking; swipe a card sideways to
clear that app's notifications, or one message inside an open card), the music card (swipe it away to hide it until
something else plays, or until it plays again if it was paused), and Camera,
Flashlight and Timer around a big unlock button in the thumb corner. Under the date: your next alarm, the weather and the
battery. Deliveries, rides, timers and downloads that are still going get a **live card** at the top with a progress
bar or a running clock. Double-tap an empty spot to turn the screen off (uses Double-tap to lock). Swipe up anywhere or tap the button to unlock:
that hands off to Android's own fingerprint, face or PIN, so the phone is exactly as secure as before.

Turn it on, then do the one-time setup on the same page:

| Step | Why |
|---|---|
| **Show over the lock screen** (Display over other apps) | lets Ticker put its lock screen up when the screen turns off |
| **Keep Ticker awake** (battery) | stops Samsung's battery saver from closing it |

Options: Big or Stacked clock; notifications show everything, app names only, or nothing; **Private apps** (their
notifications only show the app name and count until you unlock, with a one-tap "add your money apps"); quick replies
and the music card on or off. **Try it now** shows it right away. It never covers a phone call. Android doesn't let apps
replace the PIN pad or the Always On Display, so those stay Samsung's.

**If it doesn't show:** Lock screen settings › **Last time** says what happened the last time the screen turned off
(it showed, it was skipped for a call, Android refused, or another app such as Android Auto was in front and Ticker
brought it back when the screen turned on). It only steps aside for a real call: a phone call, ringing, or a calling
app that shows a call notification.

## Backups

Gear › Backup. **Back up now** saves your wheel, folders, dock, groups, colors, icons, app names, hidden and paused apps,
living theme and lock screen settings to `Downloads/Ticker`. **Daily backup** (on by default) does it once a day and keeps the last 7.
Tap **Saved to › Choose folder** to save them somewhere else instead, such as an SD card or a folder a cloud app keeps in sync,
so they survive a lost phone. **Save to Downloads › Ticker again** goes back.
After reinstalling, tap **Restore** and pick the newest `ticker-backup-….json` file.

## How it is put together

- `src/` is the screen: `index.html`, `style.css`, `app.js`, `core.js` for the logic that doesn't touch the phone,
  `glyphs.js` for the Glow Pro app icons, and `lock.html` / `lock.css` / `lock.js` for the lock screen.
- `android/java/MainActivity.java` is the phone side: listing and opening apps, their icons (and one-color icons) and Android categories,
  app usage, the inbox and replies, music controls, vibration, contacts, settings pages, the clipboard, and backup files.
- `android/java/LockService.java` locks the screen for double-tap to lock, and keeps the lock screen ready.
- `android/java/LockActivity.java` is the lock screen (same phone side as the home screen, shown over Samsung's lock);
  `LockScreen.java` puts it up when the screen turns off.
- `android/java/NotifCounter.java` keeps the waiting notifications per app (in memory only).
- `tests/check.js` checks the logic in `core.js` and the icon list in `glyphs.js`.

Every push builds the APK with GitHub Actions and posts it under Releases. The Inter and Space Grotesk fonts
(SIL Open Font License) are downloaded and bundled during the build.
The signing key and its password are in this repo, so install only from this repo's Releases page.
