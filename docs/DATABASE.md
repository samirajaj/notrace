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
