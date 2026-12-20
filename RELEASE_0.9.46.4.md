# Student workspace recovery
- The main application now waits for the student workspace loader and retries missing modules once per attempted entry.
- Mounting clears obsolete click handlers and prevents duplicate workspaces. A permanent module failure exposes a retryable entry and standalone page link.
- Versioned offline fallback does not substitute a different release from the worker's cache.
- Browser regression checks cover main-page navigation during startup, temporary and persistent script failure, existing principal setting, and the standalone reports/attendance suite. No database schema or student data changes.
