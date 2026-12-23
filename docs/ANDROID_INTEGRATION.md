# Android integration

```mermaid
flowchart LR
    Grant[Owner grants special access] --> Bind[System binds listener]
    Bind --> Post[Posted callback]
    Post --> Gate{Same profile, selected and granted?}
    Gate -->|No| Drop[Discard]
    Gate -->|Yes| Parse[Bounded extras on worker]
    Parse --> Save[Transactional snapshot]
    Bind --> Disconnect[Disconnect or process loss]
    Disconnect --> Bind
```

Declare [NotificationListenerService](https://developer.android.com/reference/android/service/notification/NotificationListenerService) with the system binding permission and a non-exported service. The user controls [notification listener settings](https://developer.android.com/reference/android/provider/Settings#ACTION_NOTIFICATION_LISTENER_SETTINGS). Check the exact component through [NotificationManager](https://developer.android.com/reference/android/app/NotificationManager#isNotificationListenerAccessGranted(android.content.ComponentName)). A grant does not prove the service is connected. No posting permission, accessibility service, foreground polling daemon or boot receiver is needed.

Callbacks arrive on the main thread. Defer parsing and disk work. Wait for connection, request rebind only when appropriate and listen for new posts after reconnect. Do not replay older active notifications after consent changes. Force-stop, reboot, OEM background policy, low-memory process loss and in-flight work can cause gaps. Low-RAM devices through Android 10 and work profiles have listener restrictions. Some sideloaded installs restrict special settings. Respect policy blocks.

Use [Notification extras](https://developer.android.com/reference/android/app/Notification) and MessagingStyle where available. Skip group summaries to avoid double counts. Preserve child group keys. Custom RemoteViews, attachment URIs, private text and removed media may be unavailable. [Android 15](https://developer.android.com/about/versions/15/behavior-changes-all#otp-redaction) can redact one-time codes. Never infer hidden content.

Use [intent visibility](https://developer.android.com/training/package-visibility/declaring) for MAIN/LAUNCHER and PackageManager labels and icons. Apps without a visible launcher entry may be absent. No QUERY_ALL_PACKAGES permission.
