# Android integration

```mermaid
flowchart LR
    Grant[Owner grants special access] --> Bind[System binds listener]
    Bind --> Post[Posted callback]
    Post --> Gate{Same profile, selected and granted?}
    Gate -->|No| Drop[Discard]
    Gate -->|Yes| Parse[Bounded extras on worker]
    Parse --> Save[Transactional snapshot]
    Bind --> Disconnect[Service disconnected or destroyed]
    Disconnect --> Retry{Access still granted?}
    Retry -->|Yes| Rebind[Bounded rebind requests]
    Retry -->|No| Stop[Stop retrying]
    Rebind --> Bind
```

Declare [NotificationListenerService](https://developer.android.com/reference/android/service/notification/NotificationListenerService) with the system binding permission and a non-exported service. The user controls [notification listener settings](https://developer.android.com/reference/android/provider/Settings#ACTION_NOTIFICATION_LISTENER_SETTINGS). Check the exact component through [NotificationManager](https://developer.android.com/reference/android/app/NotificationManager#isNotificationListenerAccessGranted(android.content.ComponentName)). A grant does not prove the service is connected. No posting permission, accessibility service, foreground polling daemon or boot receiver is needed.

Callbacks arrive on the main thread. Defer parsing and disk work. Wait for connection, request rebind only when appropriate and listen for new posts after reconnect. Do not replay older active notifications after consent changes. Force-stop, reboot, OEM background policy, low-memory process loss and in-flight work can cause gaps. Low-RAM devices through Android 10 and work profiles have listener restrictions. Some sideloaded installs restrict special settings. Respect policy blocks.

The application owns one recovery sequence on the main looper. A disconnect, service teardown or activity resume while disconnected schedules up to three requests after delays of 1, 4 and 15 seconds. Each attempt checks the exact grant again. A connection callback, revocation or manual retry invalidates pending work. A manual retry makes one immediate request if still allowed and disconnected. No archive queue capacity, React Native timer, persistent job or additional permission is required. After process death Android can bind the service again. Opening the app gives it another opportunity to request a connection.

On API 28 and later, [ActivityManager.isBackgroundRestricted](https://developer.android.com/reference/android/app/ActivityManager#isBackgroundRestricted()) can report an explicit restriction even while the listener is connected. Normal battery optimization alone does not trigger a warning. Manufacturer-specific settings may be invisible to this API. Background help remains available from the saving status sheet. Only the owner can change these settings.

Use [Notification extras](https://developer.android.com/reference/android/app/Notification) and MessagingStyle where available. Skip group summaries to avoid double counts. Preserve child group keys. Custom RemoteViews, attachment URIs, private text and removed media may be unavailable. [Android 15](https://developer.android.com/about/versions/15/behavior-changes-all#otp-redaction) can redact one-time codes. Never infer hidden content.

Use [intent visibility](https://developer.android.com/training/package-visibility/declaring) for MAIN/LAUNCHER and PackageManager labels and icons. Apps without a visible launcher entry may be absent. No QUERY_ALL_PACKAGES permission.

## Runtime boundaries

ArchiveRuntime uses a single worker and a queue of 128 operations. Saturation or malformed delivery raises an in-memory warning. On connection only active keys are reconciled. Dismissal marks a stored key inactive. Process death can lose queued work. Access, profile, summary and self checks run before storage. Source filters are checked again on save.

NotificationParser limits ordinary text to 4,096 UTF-16 units and expanded text to 16,384. AndroidX MessagingStyle extraction reads up to 100 current and 25 historical items from each delivered window. The actual count depends on the publisher and platform. Historical items and outgoing context start without an unread badge. Store available sender names, source timestamps, MIME types and bounded portraits. Android 9 and later expose framework icon types, allowing embedded bitmaps and system or publisher resources to be checked before loading. Earlier devices skip uninspectable icons. EXTRA_PICTURE bitmaps and Android 12+ EXTRA_PICTURE_ICON bitmap icons are considered for JPEG encoding up to 2048 pixels per side, 8 MiB decoded and 512 KiB encoded. Unsupported notification media never triggers a provider request.

NativeMedia owns the separate [local file flow](MEDIA.md). Imports, thumbnail reads and explicit exports use separate bounded queues. ArchiveRuntime serializes SQLite mutations. Schema 10 preserves legacy JPEG references and distinguishes previews from files with optional user-confirmed links. Schema 11 backfills media totals and maintains them through transactional triggers, including cascading deletes. It records completed library scans by volume, collection and database version.

When paired, NativeCloud schedules network-constrained work using JobScheduler. A change requests a one-off job and a periodic job checks for remote edits. The 15-minute period is a scheduling request. Android can defer execution. RECEIVE_BOOT_COMPLETED allows persisted jobs. There is no custom boot receiver. Each preview request uploads at most ten records. Detailed sync sends one notification and up to eight changed messages at a time. Both modes receive at most fifty commands per exchange. The user may also request a manual sync.

The UI calls NativeArchive through generated methods. Android owns package discovery, icons, grant state, preferences and database updates. While active, the UI checks the lightweight revision and connection state every five seconds and refreshes on resume.
