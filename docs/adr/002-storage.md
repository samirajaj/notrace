# 002 · Single native archive owner

**Status** Accepted on 2026-12-23.

**Context** Delivery may occur before the first Activity or after UI teardown. Two connections with separate migration code would compete.

**Decision** Use Android [SQLiteOpenHelper](https://developer.android.com/reference/android/database/sqlite/SQLiteOpenHelper), transactions, foreign keys and numbered upgrades. Use app-private files for bounded images. Use indexed keyset paging and escaped literal substring search across previews and messages.

**Alternatives** Room offers checked queries at the cost of an additional compiler plugin. JavaScript SQLite would require a running runtime or a second owner. FTS tokenization complicates partial matches and Arabic search and duplicates sensitive text.

**Rationale** The schema is small. Platform SQLite supports the needed constraints and migrations without native packaging changes. Literal search is predictable across devices.

**Consequences** Write explicit cursor mapping and migration tests. Substring scans can slow down on large archives. Revisit FTS using measured workloads. Background retention is opportunistic, so elapsed retention is not a guaranteed erase deadline.
