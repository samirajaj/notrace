# Archive data model

```mermaid
erDiagram
    applications ||--o{ notifications : posts
    notifications ||--o{ messages : contains
    notifications |o--o{ media : owns_or_links
    applications ||--o{ media_rules : enables
    applications ||--o{ media_folders : authorizes
    preferences {
        string key PK
        string value
    }
```

| Table | Meaning |
| --- | --- |
| applications | Package primary key, last known display label and monitoring flag. No rows for never-selected sources. |
| notifications | Integer primary key, package foreign key, system key, ID, tag, title, text, expanded text, subtext, summary, conversation, category, channel, group, flags, posted/captured/updated epoch milliseconds, favorite and duplicate tracking. |
| messages | Notification foreign key plus ordinal, sender, body, sender timestamp and first local save time. |
| media | Private filename, source, app, type, size, timestamps, optional content hash and optional notification association. |
| media_rules, media_folders | Per-package opt-in times for types and direct folders. |
| media_seen, media_scans | Source identifiers already processed and completed library scan positions. |
| media_limits, media_usage | Storage policy, total bytes used and per-app counts and bytes grouped by type. |
| preferences | Validated preference keys and string values for onboarding, language, appearance and retention. |

Page by descending event time, notification ID and message ordinal. Ordinary notifications use ordinal -1. Index package and favorite timelines and key lookup. Delete dependent rows with cascade. Append newly observed messages in the same transaction as the notification update. Keep existing snapshots when a package is disabled. Track schema version with SQLite user_version. Do not drop the store on upgrade failure.

## Implemented storage contract

Schema 1 creates applications, preferences, notifications and messages. Schema 2 adds attachments. Schema 3 adds a single optional `cloud_link` and a `cloud_items` row per synchronized notification. The link stores the server origin, a sealed token, device ID, command cursor and sync status. Triggers mark new records and subsequent changes for upload. Deleting a local record retains a pending removal until the server acknowledges its revision. ArchiveSchema runs upgrades in SQLiteOpenHelper's transaction. Each post is identified by package and Android key while active. An exact repeated snapshot is ignored. A newer update refreshes notification fields while preserving the original capture time and favorite. Removal or a change between explicit conversation titles closes the active key.

Schema 4 adds local capture times and timeline indexes for messages. Existing message rows retain their sender, body and timestamp, with notification time as the fallback. A message notification without structured messages contributes its saved text preview. When rolling windows overlap, the archive compares sender, text, timestamp and the number of identical occurrences within the window. Consecutive identical plain previews have no reliable message identity and collapse into one entry. Deleting a notification also removes all its messages. Notification favorites and individual message stars are independent.

Schema 5 groups notifications by package and Android shortcut ID. At this version each notification without a shortcut has a separate identity. Pins and capture exclusions are local. Schema 6 stores normalized search keys alongside original text. Schema 7 adds individual message stars, folders and many-to-many folder membership. Removing a folder preserves archive data. Deleting a message through expiry also clears its memberships.

Schema 8 adds a unified inbox view, unread flags, supplemental notification fields and content-addressed 96 × 96 PNG thumbnails. Upgrades start existing history as read. New direct messages can share an app-scoped sender key when a stable shortcut is absent. Alerts use the app and channel or category. Text names alone never combine distinct notification keys. Where the app supplies a stable identity, overlapping messages can also be matched across reposts.

Schema 9 stores a separate consent flag for detailed sync and a queue of message changes. Existing links remain preview-only. A missing queued ordinal propagates expiry. Acknowledgment only removes work for the revision sent. Reading status is seeded on first upload and then maintained independently on the dashboard.

Schema 10 migrates the former attachments table to media without rewriting existing files. A notification can own multiple embedded previews. Deleting the notification cascades to its previews and clears optional links to independent files. New files are encrypted in private storage. See [media retention and consent](MEDIA.md).

Schema 11 seeds media_usage and media_limits.used from existing rows. SQLite triggers maintain these values in the same transaction as inserts, updates and deletes. The quota counts payload bytes. Clearing history also resets media_seen and media_scans, invalidates pending imports and advances the opt-in times for future copies.

ArchiveStore returns 40 items per notification page. Search treats percent and underscore literally. Arabic diacritics, tatweel, alef variants, whitespace and common Arabic digit forms are normalized for matching. Retention uses the first local save time of each message and the last update of each notification. It includes favorites. Removing history preserves monitoring choices. Inline JPEG files are limited to 512 KiB each. An interrupted write can leave a private orphan until the next cleanup. The storage count includes SQLite sidecars and picture bytes. Free SQLite pages can be reused after deletion, so the file may stay the same size.

## Hosted archive

The Docker service owns a separate SQLite schema at version 2. Upgrading from version 1 preserves existing previews. Message ordinals are scoped to one parent notification. Inbox queries group by device, package and conversation and paginate by time, ID and ordinal. Pictures are shared by digest and pruned after records are removed. Each entry is unique by device and random remote ID. Server revisions reject stale writes. Commands carry increasing sequence IDs and remain until acknowledged by the device. Deleted IDs prevent old batches from restoring deleted text. Unlinking cascades through entries, commands and deleted IDs. A browser page returns up to 30 rows with a short body. Only the detail route returns expanded text. Use one service instance per volume. Stop the service before copying a complete data volume for backup and protect the owner volume separately.
