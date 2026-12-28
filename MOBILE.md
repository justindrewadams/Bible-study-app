# iPhone and Android apps

The apps are built with [Capacitor](https://capacitorjs.com). Each one is a native app (its own icon,
splash screen, full-screen window and store listing) that opens **https://ancientpathfinder.com** inside it.

| Piece | Where |
| --- | --- |
| App settings (name, ID, which site it opens) | `capacitor.config.ts` |
| Android project (open in Android Studio) | `android/` |
| iPhone project (open in Xcode) | `ios/` |
| Page shown when there's no internet | `mobile/www/offline.html` |
| Icon and splash-screen sources | `assets/` (`npm run mobile:assets` remakes every size) |
| Test builds on GitHub | `.github/workflows/mobile.yml` |

**App ID:** `com.ancientpathfinder.app`. This is permanent once the app is in a store, so change it in
`capacitor.config.ts` (and run `npx cap sync`) now if you'd like something else.

## Why the apps open the live site

The site's sign-in cookie, passkeys, account service, ESV relay and Turnstile check only work on
`ancientpathfinder.com`. Opening the live site keeps all of them working with no changes, and every
push to `main` updates the apps as well as the website: no new store release is needed for app changes.
A store update is only needed when the app shell itself changes (icon, name, app settings).

Links to other sites (ESV.org, Wikipedia…) open in the phone's browser.

## Try it

**Android, no setup:** the build runs on every pull request that changes the apps (or open **Actions → Build mobile apps → Run workflow**). When it finishes,
download `ancient-pathfinder-android-debug` at the bottom of the run, unzip it, copy `app-debug.apk`
to an Android phone and open it (allow "install unknown apps" when asked).

**On your computer:**

```bash
npm install
npm run mobile:android   # opens Android Studio (install it from developer.android.com/studio), then press Run
npm run mobile:ios       # Mac only: opens Xcode (from the Mac App Store), pick a simulator or your iPhone, press Run
```

## Publish to the stores

### Google Play (any computer)

1. Make a Google Play developer account: <https://play.google.com/console> ($25 once).
2. In Android Studio: **Build → Generate Signed App Bundle / APK → Android App Bundle**, create an upload
   key and **keep the key file and passwords safe** (you need them for every update).
3. In Play Console create the app, upload the `.aab`, and fill in the store listing (description, screenshots,
   the privacy policy link: `https://ancientpathfinder.com/#privacy`) and the Data safety form (accounts
   collect an email address; notes are stored on your server).
4. Before each update, raise `versionCode` (and `versionName`) in `android/app/build.gradle`.

### Apple App Store (needs a Mac with Xcode)

**Status (28 Dec 2026):** version 1.0 build 1 is on TestFlight. The listing text, privacy answers and review notes are in
[APP_STORE.md](APP_STORE.md).

1. Join the Apple Developer Program: <https://developer.apple.com/programs/> ($99 a year).
2. In Xcode open `ios/App/App.xcodeproj`, select the **App** target → **Signing & Capabilities**, and choose your team.
3. **Product → Archive**, then **Distribute App → App Store Connect**.
4. In App Store Connect (<https://appstoreconnect.apple.com>) add screenshots, the description, the privacy
   policy link and the privacy questions, then submit for review. TestFlight lets you try it first.
5. Before each update, raise the **Version** and **Build** numbers on the App target's General tab.

Apple sometimes turns down apps that are "just a website" (guideline 4.2). Ancient Pathfinder is a full
interactive study tool, which helps; if it's turned down, natural next steps are native features such as
offline reading of the public-domain translations. The apps already have native extras the website
doesn't: study plan reminders, Near me with the phone's location, the phone's own share sheet, and links that
open in the app (below).

## Phone features (study plan reminders, Near me, sharing)

These use Capacitor plugins built into the app itself (`@capacitor/local-notifications`, `geolocation`, `share`,
`app`), so **they arrive with the next store build**: phones running an older build keep working, without them
(the website's versions are used instead: a calendar file for reminders, the browser's location, copying links).

| Feature | What the phone asks | Where it's set up |
| --- | --- | --- |
| Plan reminders | "Allow notifications?" when you first turn on a reminder | `src/lib/reminders.ts`; Android `POST_NOTIFICATIONS` in `AndroidManifest.xml` |
| Near me | "Allow location?" when you first tap Near me | `src/lib/location.ts`; iPhone `NSLocationWhenInUseUsageDescription` in `ios/App/App/Info.plist`; Android location permissions in `AndroidManifest.xml` |
| Share | nothing | `src/lib/share.ts` |
| Saving files (your data, Word documents) | nothing; opens the share sheet ("Save to Files", Mail…) | `src/lib/saveFile.ts` (`@capacitor/filesystem`); iPhone `ios/App/App/PrivacyInfo.xcprivacy` |
| Pictures in lessons | "Allow camera?" only for "Take Photo" on iPhone | the picture box in `LessonEditor.tsx`; iPhone camera and photo messages in `Info.plist` |

The apps can't print, so the print preview there points to the Word document or the website.

Reminders are scheduled on the phone (up to 60 ahead, refreshed each time the app opens) and say only
"Day 4 of 30: John 1–3", never Bible wording. In App Store Connect's privacy questions, location is
"not collected" (it never leaves the phone).

After changing plugins, run `npx cap sync` before building.

## Links that open the app

Shared links are ordinary addresses such as `https://ancientpathfinder.com/#person/paul_2479`, so they work for
anyone in a browser. With the app installed, the phone opens them in the app instead (iPhone "universal links",
Android "App Links"). This needs the same two values as passkeys (below): once `mobile/app-links.json` has them,
`npm run build:app-links` adds the link rules to the files the site publishes. Until then links simply open the
website.

| Piece | Where |
| --- | --- |
| iPhone: `applinks:ancientpathfinder.com` | `ios/App/App/App.entitlements` |
| Android: the `autoVerify` link filter | `AndroidManifest.xml` |
| The app reading the link | `src/lib/applinks.ts` |

## Passkeys in the apps

Email and password sign-in work in the apps as on the website. **Passkeys** also need proof that the apps and
`ancientpathfinder.com` belong together. Everything is set up except two values you get once the developer
accounts exist:

1. **Apple Team ID**: <https://developer.apple.com/account> → Membership details (10 letters and digits).
2. **Android signing fingerprint**: Play Console → your app → **Test and release → App integrity → App signing**,
   "SHA-256 certificate fingerprint" (`AB:CD:…`). Add the **upload key** fingerprint from the same page too, so
   builds you install yourself work. For a test build on your own phone, `cd android && ./gradlew signingReport`
   shows the debug key's.

Put them in `mobile/app-links.json`:

```json
{
  "appleTeamId": "AB12CD34EF",
  "appId": "com.ancientpathfinder.app",
  "androidCertSha256": ["AB:CD:…:EF", "12:34:…:56"]
}
```

Then:

```bash
npm run build:app-links    # writes public/.well-known/apple-app-site-association and assetlinks.json
npm run build:accounts     # the account service accepts passkeys from the Android app
```

Commit and push to `main` (the site publishes the two files), and the new
`accounts/accounts-worker.js` goes to Cloudflare by itself (see "Automatic updates" in `accounts/README.md`).

| Piece | Where |
| --- | --- |
| The two values | `mobile/app-links.json` |
| Files the site publishes | `public/.well-known/` (made by `scripts/build-app-links.mjs`) |
| iPhone: "Associated Domains" (`webcredentials:ancientpathfinder.com`) | `ios/App/App/App.entitlements`. Xcode needs the Associated Domains capability on your Apple ID; it offers to turn it on when you first sign the app. |
| Android: passkeys in the app window, and the link back to the site | `MainActivity.java`, `asset_statements` in `AndroidManifest.xml` and `strings.xml` |
| Account service: accepts the Android app's passkeys | `ANDROID_APP_ORIGINS` in `accounts/src/worker.ts` |

Passkeys need iOS 16 or later, and on Android a recent Android System WebView (updated through Play). On older
phones passkeys may not work inside the app, but password sign-in always does.
