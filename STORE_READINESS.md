# Nippur Store Readiness — Android 0.9.51.0 TWA candidate / web 0.9.49.0
## Phase 1
- Separate student sign-in: recheck active admin before requests, reject stale sign-ins after logout, bind refresh to original identity, reject non-approved endpoints/private keys. Tests use synthetic responses only.
- Updated privacy disclosure for student/guardian data, cloud/local handling, exports and limitations.
- Read-only SQL inventory for database administrators. No production migration.
## Phase 1.2
- Optional encrypted local timetable workspace backup: AES-256-GCM with random salt and IV, PBKDF2-SHA256 (600,000 iterations). No password persistence. Validate and preview without writes.
- Confirmed local restoration through one IndexedDB transaction including recovery copy, blocked if signed in or cloud linked. Cloud student records, account tokens and other workspaces are not included.
- Disposable PostgreSQL tests for the repository draft school-scoped RLS schema; not proof of deployed Masar database authorization.
## Mobile UX 1
- Quick phone navigation to students, teachers and timetable; full menu retains additional sections.
- Responsive roster with visible edit and card actions, labelled fields, larger controls, and screen-only styling. Browser regression tests at phone and desktop widths use synthetic records.
- Masar hardening draft remains unapplied; verify on isolated staging before touching production.
## Mobile App Foundation
- Startup and network status; no automatic reload on reconnect or worker activation. Installation entry, Safari guidance and explicit update action.
- Service worker limits persistent cache to named static assets; no query strings or Authorization requests cached; cloud access still requires connection and authentication.
- Android TWA packaging plan under android/; package ID proposed, API 36 target, signing and root Digital Asset Links remain unconfigured. No APK/AAB built or uploaded.
## Android Application Studio
- Actual Android Gradle project (API 36), branded native launcher and browser-based TWA route; separate debug package, no embedded WebView or native collection of school data.
- CI builds a debug APK and unsigned release AAB; artifact inspection, lint and signature checks. Physical device and verified TWA remain untested until completed separately.
- Android package ID proposed, signing and association unconfigured. Do not distribute a debug APK publicly.
## Preview recovery 0.9.50.1
- Physical device displayed native launcher again after confirmation; preview now uses direct fixed HTTPS intent and explicit browser chooser. No change to production TWA association, web release, or database. Retest on S25 Ultra.
## Android Integration Studio 0.9.51.0
- Separate direct-launch candidate; native entry still provides recovery. Existing diagnostic and release builds remain separate.
- CI generates a certificate-bound Digital Asset Links draft from the exact signed APK. No root association, custom domain, release signature, or production data touched. Verified full-screen and device acceptance remain pending.
## Blocking gates before public distribution
- Developer privacy contact approved and published; finalize retention/deletion process. Complete accurate Data safety declarations.
- Verify production RLS and RPC grants privately; test two distinct schools, unauthenticated, teacher and inactive admin with synthetic data in an isolated staging environment. Client guards are not proof of database authorization.
- Verify account removal workflow and deletion request URL as applicable; protect legally required school records.
- Test physical Android phones, printing, interrupted sync, backup and restore without production student data.
- Prepare signed AAB and current target SDK; configure Digital Asset Links if using Trusted Web Activity.
- Create dedicated demo school for reviewers with synthetic data only, never production access.
- Complete Play Console review and applicable closed testing.
