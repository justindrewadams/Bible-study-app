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

1. Join the Apple Developer Program: <https://developer.apple.com/programs/> ($99 a year).
2. In Xcode open `ios/App/App.xcodeproj`, select the **App** target → **Signing & Capabilities**, and choose your team.
3. **Product → Archive**, then **Distribute App → App Store Connect**.
4. In App Store Connect (<https://appstoreconnect.apple.com>) add screenshots, the description, the privacy
   policy link and the privacy questions, then submit for review. TestFlight lets you try it first.
5. Before each update, raise the **Version** and **Build** numbers on the App target's General tab.

Apple sometimes turns down apps that are "just a website" (guideline 4.2). Ancient Pathfinder is a full
interactive study tool, which helps; if it's turned down, natural next steps are native features such as
offline reading of the public-domain translations, share sheets, or reading-plan reminders.

## Passkeys in the apps

Email sign-in works as on the website. For **passkeys** inside the apps, both stores need proof that the
app and `ancientpathfinder.com` belong together:

- **iPhone:** add the **Associated Domains** capability in Xcode with `webcredentials:ancientpathfinder.com`,
  and publish `https://ancientpathfinder.com/.well-known/apple-app-site-association` containing
  `{"webcredentials":{"apps":["<TEAMID>.com.ancientpathfinder.app"]}}` (your Team ID is on the Apple developer site).
- **Android:** publish `https://ancientpathfinder.com/.well-known/assetlinks.json` with the app's signing-key
  fingerprint (Play Console → Setup → App signing shows it, and the file to copy).

Both files can go in `public/.well-known/` so the site deploy publishes them.
