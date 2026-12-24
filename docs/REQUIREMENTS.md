# Acceptance criteria

| Area | Observable result |
| --- | --- |
| Consent | Explain local storage and broad Android access. Show current grant, open Settings on request and recheck on resume. Start with no monitored apps. |
| Selection | Find launcher-visible apps by name or package, switch individually and see enabled sources. Deselecting stops future writes and preserves history. |
| Capture | Persist only eligible posts without JavaScript. Handle sparse, grouped, repeated, updated, Arabic, emoji and oversized posts. Continue on subsequent posts after a malformed one. |
| Inbox | Show one entry per identified conversation, unread counts, available sender portraits and source icons. Opening preserves unread state unless explicitly enabled. Never invoke a source-app action. |
| History | Show newest first by date, app and time. Page results, combine text, date, package and favorite filters. Handle loading, empty, revoked and failure states. |
| Detail | Show captured fields, messages, metadata and supported inline artwork. Copy by explicit choice. Delete one or clear history with confirmation. Reading status belongs to the archive only. |
| Controls | Report daily activity, totals, monitored count, storage and per-app counts. Persist retention, system/light/dark and English/Arabic preferences. Show version, GitHub and privacy information. |
| Quality | Support LTR/RTL, scalable text, TalkBack and touch targets. Build via npm lockfile and Gradle wrapper. Check offline behavior, upgrades and signatures before distribution. |
| Dashboard | Owner-only sign-in, expiring phone pairing, optional history and separate thumbnail and message consent, search, favorites, deletion, revocation and persistent SQLite under Docker Compose. Test offline recovery and TLS configuration. |

Out of scope for this iteration are multi-user accounts, complete message recovery, exports and Play distribution. Export would require explicit destination and disclosure. The optional screen lock must allow unattended capture.
