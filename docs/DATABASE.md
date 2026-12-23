# Archive data model

```mermaid
erDiagram
    applications ||--o{ notifications : posts
    notifications ||--o{ messages : contains
    notifications ||--o| attachments : includes
    preferences {
        string key PK
        string value
    }
```

| Table | Meaning |
| --- | --- |
| applications | Package primary key, last known display label and monitoring flag. No rows for never-selected sources. |
| notifications | Integer primary key, package foreign key, system key, ID, tag, title, text, expanded text, subtext, summary, conversation, category, channel, group, flags, posted/captured/updated epoch milliseconds, favorite and duplicate tracking. |
| messages | Notification foreign key plus ordinal, sender, body and sender timestamp. |
| attachments | Notification foreign key, private file reference and byte count for one supported picture. |
| preferences | Validated preference keys and string values for onboarding, language, appearance and retention. |

Use descending posted time plus immutable row ID as a cursor. Index package and favorite timelines and key lookup. Delete dependent rows with cascade. Bound writes and replace message children within the same transaction. Keep existing snapshots when a package is disabled. Track schema version with SQLite user_version. Do not drop the store on upgrade failure.

## Implemented storage contract

Schema 1 creates applications, preferences, notifications and messages. Schema 2 adds attachments. ArchiveSchema runs upgrades in SQLiteOpenHelper's transaction. Each post is identified by package and Android key while active. An exact repeated snapshot is ignored. A newer update replaces the snapshot and its children while preserving the original capture time and favorite. Removal closes the active key. If removal is missed and Android reuses the key before reconciliation, the newer snapshot can replace the earlier one.

ArchiveStore returns 40 items per page. LIKE metacharacters are escaped. SQLite's case folding applies to ASCII. Retention uses last update time and includes favorites. Removing history preserves monitoring choices. Inline JPEG files are limited to 512 KiB each. An interrupted write can leave a private orphan until the next cleanup. The storage count includes SQLite sidecars and picture bytes. Free SQLite pages can be reused after deletion, so the file may stay the same size.
