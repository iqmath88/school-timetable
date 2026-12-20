# Nippur 0.9.46.0 — Warning Studio 2.7

- Official frontend release of student warning review, issue, notification, cancellation and printable A4 warning letter.
- Cancellation preserves the record, requires a reason, and uses status plus updated_at optimistic filters.
- Admin-only adapter guards; date validation; no changes to students, attendance, schema or database migrations as part of deployment.
- Refresh PWA asset/cache version; existing persistent data and storage keys remain unchanged.

Verification: Actions run 203 passed domain tests and Chromium/WebKit with isolated mock records; the Chromium warning output was one A4 portrait PDF page (594.96 × 841.92 pt). The school administrator explicitly approved release based on automated checks, without modifying the database. Authenticated staging lifecycle and physical iPad/printer checks remain deferred; this release does not certify those checks.
