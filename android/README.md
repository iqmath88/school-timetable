# Nippur Android Application Studio — 0.9.51.0 candidate

This is an Android Studio Gradle project, not a replacement for the published web app. The preview launcher opens the existing school-timetable website via a direct Android HTTPS intent, with a browser chooser as recovery. The unsigned release candidate retains the Android Browser Helper TWA route for later origin verification. No embedded WebView, app-owned student database, account tokens, or native JavaScript bridge. The browser controls session history, back navigation, PDF downloads, printing and sharing. Browser session/storage may be shared with existing website use; use **synthetic accounts only** for testing.

## Build and test

- JDK 17; Gradle 8.13; Android SDK platform 36 / build tools 36.0.0. Open the `android/` directory in Android Studio or run from repository root:
  ```sh
  gradle -p android :app:assembleTwaPreview :app:bundleRelease :app:lintTwaPreview
  ```
- The Android Candidate workflow builds and uploads a dedicated direct-launch TWA debug candidate (package ID `io.github.iqmath88.nippur.twa.preview`) and an **unsigned**, non-installable release AAB. Download the artifacts from the workflow run only after all checks succeed. Debug signing is disposable and future builds may need uninstall/reinstall of the preview app; never use a debug key for Play. Browser data is managed separately.
- The preview asks for confirmation before opening the existing web origin. If the default browser does not open, select the browser chooser and choose Chrome or Samsung Internet. The preview reports the launch request, not page load success. This change addresses a physical-device report of the previous helper returning to the native entry screen. No private test credentials or synthetic school are bundled. The release package ID is proposed; confirm it before Play registration.
- Test launcher, landscape, Android Back, authentication, offline shell, PDF downloads, system share/print and sign-out on an Android device with no real student records. Full-screen TWA requires Digital Asset Links; the visible browser toolbar is expected until verified. No origin-wide association is published.

## Release gates

1. Before external beta, create a dedicated staging school using synthetic data and verify production RLS separately. Do not upload production account details or real student data.
2. Confirm origin ownership. On GitHub Pages the association belongs at the origin root `https://iqmath88.github.io/.well-known/assetlinks.json`, not project subpath. Prefer a dedicated domain if other projects share the origin. Publish only the verified Play App Signing certificate fingerprint, never a placeholder/debug certificate.
3. Confirm signing and package ID, configure protected upload key outside the repository, verify release bundle and device behavior, complete Play data safety and applicable account deletion requirements.
4. Verify API requirements again at release. Android is separate from Apple App Store submission.
5. No store registration or publication authorized by this candidate.

References:
- https://github.com/GoogleChrome/android-browser-helper
- https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/
- https://support.google.com/googleplay/android-developer/answer/11926878

## TWA Integration 0.9.51.0

The separate `twaPreview` build launches the internal TWA activity immediately, with the native screen retained for recovery on return. The usual `debug` build still opens the browser directly. The workflow generates an association **draft** from the actual signing certificate, never publishes it automatically. Until the domain's root `/.well-known/assetlinks.json` contains the exact approved statement, a full-screen experience is not guaranteed. Do not install or associate the debug candidate for public distribution; test only with synthetic school data. New CI runs may produce different certificate fingerprints. For permanent Android distribution, sign through a controlled key process and associate the actual Play App Signing certificate, not a candidate debug key. The production website and existing local sessions are not migrated.


## Dedicated-origin integration 0.9.52.0

- The origin is a build-time Gradle property, not an externally supplied Intent URL. Use a verified dedicated HTTPS origin, e.g. `-PnippurOrigin=https://nippur.example` (reserved example, NOT a working deployment). Android start URL, privacy URL and native DAL statements are derived together. The existing GitHub site is unchanged.
- Automatic CI builds against the reserved example origin and uploads no installable artifacts. Only manually dispatch with the actual owned, authorized staging origin after it is configured. A debug APK and DAL draft are test-only; retain the exact artifact pair.
- Do not point the new host at real school records yet: the current web shell contains production Supabase integration. The separate domain has different cookies, IndexedDB and local storage. No automatic migration, no public debug trust on the shared GitHub origin. Use a synthetic isolated staging backend and validate authentication/RLS before testing the full app.
- Check the root HTTPS association after publishing the approved test certificate on an isolated staging origin:
  `python3 android/verify_origin.py https://YOUR-OWNED-HOST path/to/assetlinks.json`
  It rejects redirects, incorrect content types and nonmatching identities. Then verify launch and back navigation on the physical Android device. No store publication until stable Play signing and full security gates.

## Chrome connection recovery 0.9.52.2 (isolated test only)
The TWA preview now waits for explicit consent, connects to the installed stable Chrome package via Custom Tabs, and requests a TWA using the returned session. A bounded eight-second timeout, binding failure, and null session are surfaced in Arabic. Browser diagnostic fallback is clearly separate. Chrome, not the launcher, determines trust; verify the new APK certificate on the isolated origin and test physically. No database access, production merge or public distribution. The previous preview signing identity may differ; uninstall only the test APK if Android rejects an update.
