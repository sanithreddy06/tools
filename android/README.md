# Workbench for Android

A native Android app that contains the whole Workbench site, so all of the tools work offline on phones, tablets, foldables and Chromebooks.

## How it works

- `scripts/build-android-web.mjs` builds a static export of the site with `NEXT_PUBLIC_APP_SHELL=android` and copies it to `app/src/main/assets/site/`. That folder is generated and ignored by git.
- `SiteServer.kt` serves those files to a WebView at `https://appassets.androidplatform.net/`, with the same security headers as the website (`security-headers.ts`).
- The page and the app talk through a `WorkbenchNative` message port. Only the app's own origin can see it.

| Web feature | In the app |
|---|---|
| `<input type="file">` | System file picker (`MainActivity.Chrome.onShowFileChooser`) |
| Downloads (`lib/files/download.ts`) | Streamed to the app and saved in `Downloads/Workbench` (`FileSaver.kt`). Android 8 and 9 ask where to save. |
| `window.print()`, `printHtml()` | Android print service, including Save as PDF (`Printer.kt`) |
| Microphone (`getUserMedia`) | Runtime permission, asked only when a tool starts recording |
| Web Speech API | Android `SpeechRecognizer` and `TextToSpeech` (`SpeechBridge.kt`, `assets/shell/polyfills.js`) |
| Links to tools.saisanith.in | Open inside the app. Other links open in the browser. |
| Analytics, service worker | Not included in the app |

**Phones, tablets and foldables.** The site's responsive layout adapts to any width. The activity handles every configuration change itself (rotation, fold and unfold, split screen, freeform windows, dark mode), so the page never reloads and work in progress is kept. The app is edge to edge, with padding for the system bars, camera cutouts and the keyboard. `resizeableActivity` is on and the orientation isn't locked, which is what Play's large-screen quality guidelines ask for.

## Build locally

Requirements: Node 22, JDK 17 or newer, and the Android SDK (Android Studio installs it).

```bash
npm ci
node scripts/build-android-web.mjs            # bundle the site into the app
cd android
./gradlew assembleDebug                       # app/build/outputs/apk/debug/app-debug.apk
./gradlew bundleRelease                       # app/build/outputs/bundle/release/app-release.aab
./gradlew connectedDebugAndroidTest           # instrumented tests on a connected device or emulator
```

You can also open the `android/` folder in Android Studio. Run the bundling script first.

## CI

`.github/workflows/android.yml` runs on every pull request and on `main`:

1. Site checks (typecheck, lint, unit tests) and the static export
2. Android lint, unit tests, and the release APK and AAB (artifact `workbench-android`)
3. Instrumented tests on Pixel 7 (phone), Pixel Tablet and Pixel Fold emulators. Every page is checked for sideways overflow. Resizing must keep the page without reloading. The tests also cover saving to Downloads, the WebAssembly and worker engines, and a smoke test of the minified release build. Screenshots are in the `emulator-*` artifacts.
4. On `main`: the newest `workbench.apk` and `workbench.aab` are published to the [`android-latest` pre-release](https://github.com/sanithreddy06/tools/releases/tag/android-latest).

The version code is the CI run number, so every build on `main` can be uploaded to Play.

## Signing

Release builds are signed with the **upload key** when these repository secrets exist:

| Secret | Value |
|---|---|
| `WORKBENCH_KEYSTORE_BASE64` | the keystore file, base64-encoded |
| `WORKBENCH_KEYSTORE_PASSWORD` | keystore password |
| `WORKBENCH_KEY_ALIAS` | key alias |
| `WORKBENCH_KEY_PASSWORD` | key password |

Without those secrets, release builds are signed with a throwaway debug key. Those builds install fine for testing, but Google Play rejects them. To sign locally, put `storeFile`, `storePassword`, `keyAlias` and `keyPassword` in `android/keystore.properties`. That file is ignored by git.

To make a new upload key:

```bash
keytool -genkeypair -v -keystore workbench-upload.jks -storetype PKCS12 -alias upload \
  -keyalg RSA -keysize 4096 -validity 10000
base64 -w0 workbench-upload.jks > workbench-upload.jks.base64.txt   # value for WORKBENCH_KEYSTORE_BASE64
```

Use **Play App Signing** (the default for new apps). Google then holds the app signing key, and a lost upload key can be reset through Play Console support.

## Publishing on Google Play (the owner's steps)

1. **Developer account.** Sign up at <https://play.google.com/console/signup> (one-time US$25 fee, plus identity verification). New personal accounts must run a **closed test with at least 12 testers for 14 days** before production access is granted.
2. **Signing secrets.** Add the four secrets above in GitHub (Settings → Secrets and variables → Actions). Push to `main`, or re-run the workflow, and download `workbench.aab` from the `android-latest` release.
3. **Create the app** in Play Console. Name: Workbench. Type: App. Price: Free. Package name: `com.saisanith.workbench`. The package name is permanent once uploaded.
4. **Store listing.** Use the short and full descriptions, the 512×512 icon, the 1024×500 feature graphic, and the phone, 7″ and 10″ tablet screenshots in `store-listing/` in the project files. You can also use the `emulator-*` CI artifacts.
5. **Policy forms.**
   - Privacy policy URL: `https://tools.saisanith.in/privacy`
   - Data safety: **no data collected or shared**. Files are processed on the device. The app has no analytics and no accounts.
   - Ads: no ads. Content rating: complete the questionnaire (utility app, no user-generated content shared). Target audience: 13+ or 18+.
   - Permissions: microphone (audio recorder, microphone test, speech to text). Internet (API request tester, links).
6. **Release.** Upload the AAB to the closed testing track, add testers, and run the 14-day test. Then promote the release to production.
7. **Optional: open website links in the app.** Copy the *App signing key certificate* SHA-256 from Play Console (Setup → App signing) into `public/.well-known/assetlinks.json` on the website, in this form:

   ```json
   [{
     "relation": ["delegate_permission/common.handle_all_urls"],
     "target": { "namespace": "android_app", "package_name": "com.saisanith.workbench",
                 "sha256_cert_fingerprints": ["<SHA-256 from Play Console>"] }
   }]
   ```

## Known limits

- Very large files (hundreds of MB) can run out of WebView memory on low-end phones, just as they can in a mobile browser. If the page's renderer is killed, the app reloads it instead of crashing.
- The screen eyedropper (EyeDropper API) isn't available in Android WebView. The colour picker shows its other picking options.
- Speech to text on devices without an on-device model uses the phone's online speech service, usually Google's. The tool asks before using it.
