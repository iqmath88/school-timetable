# Android — Nippur TWA preparation (candidate)

This folder records a proposed packaging configuration, not an APK or AAB. The app is still a web application and its production RLS hardening has not been applied. Do not submit to Play before all gates in STORE_READINESS.md are satisfied.

1. Confirm the permanent package ID in TWA_PLAN.json and control of the origin. Current web hosting is a GitHub Pages project subpath. Digital Asset Links must be served from the **origin root** at https://iqmath88.github.io/.well-known/assetlinks.json, not from the school-timetable project subpath. Only use a dedicated origin you control; no association has been published.
2. On a trusted development workstation with supported JDK and Android tooling, install the current Bubblewrap CLI and initialize an empty directory using the public manifest:
   ```sh
   npm install -g @bubblewrap/cli
   bubblewrap init --manifest=https://iqmath88.github.io/school-timetable/manifest.json
   bubblewrap build
   ```
   Review generated package ID, start URL, version code, dependencies and target SDK (at least API 36 for new phone apps as of December 2026). Upgrade generated tooling if required. Create the signing key privately; never commit a keystore, password, private key or student data. Verify any resulting AAB in Play Console and test on physical Android.
3. Obtain the actual Play App Signing SHA-256 certificate fingerprint from the Play Console and configure Digital Asset Links on the controlled origin. Do not publish a placeholder fingerprint. Verify TWA full screen and browser fallback before distribution.
4. Verify sign-in, sign-out, offline/online transition, Android back navigation, soft keyboard, PDF print/export and secure handling of school records using a synthetic school. Prepare reviewer account with synthetic data, privacy URL and applicable account deletion workflow. No production student data.
5. iOS is a separate release path; home-screen installation is not App Store submission.

Official references:
- https://developer.chrome.com/docs/android/trusted-web-activity/quick-start/
- https://support.google.com/googleplay/android-developer/answer/11926878
