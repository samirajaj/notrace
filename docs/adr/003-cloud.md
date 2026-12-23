# 003 · Optional self-hosted archive

**Status** Accepted. This revises the offline-only distribution scope of decisions 001 and 002. A phone can still run without a server.

**Context** The owner wants to read and manage their own notifications from a browser. Data includes third-party messages and can include sensitive previews. Losing connectivity must never stall local capture. An internet-facing service requires a trusted host and a real domain.

**Decision** Run one TypeScript HTTP service and a static same-origin web interface in a non-root Docker container. A named SQLite volume belongs to this service alone. Add Caddy for HTTPS on a host with a domain. Bind direct development access to loopback. Use separate owner and phone credentials, expiring browser sessions, a single-use pairing code and device revocation. No public registration.

**Alternatives** PostgreSQL supports more writers and replicas but adds operations without a current need. Sharing the Android database file would expose unrelated metadata and risk corruption. A third-party hosted account adds a data processor. The server instead receives only the selected archive projection.

**Protocol** Kotlin owns a durable SQLite queue. An explicit pairing starts with future records unless the owner separately selects backfill. Each item has an opaque random ID and a monotonically increasing revision. A single network worker sends bounded batches over HTTPS outside the archive executor. Acknowledging a revision cannot clear a newer local mutation. The server queues only favorite and delete operations. Delete wins over replay. Unacknowledged browser edits win concurrent favorite changes. Neither side can execute notification actions or launch another app. Photos, Android system keys, intents and the raw extras stay on the phone.

**Consequences** Sync is eventual. The server can read stored previews, so use a trusted host and encrypted storage. This is not end-to-end encryption. Protect both volumes. Disable sync without erasing local history. Disconnecting leaves previously synced data on the server until removed there. No production exposure without owner-provided hosting and TLS. The phone listener still runs on Android. All hosted runtime services run under Compose.

**Validation** Check synthetic replay, conflicts, deletion, revoked credentials, permission boundaries, migration from version 2, offline retries, browser layouts and a phone-to-container round trip. See [Android Keystore](https://developer.android.com/privacy-and-security/keystore), [Node SQLite](https://nodejs.org/docs/latest-v24.x/api/sqlite.html), [OWASP sessions](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html) and [Caddy HTTPS](https://caddyserver.com/docs/automatic-https).
