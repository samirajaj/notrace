# Local media in 0.6.0

Open the **Media** tab for the gallery. Use its gear or **Settings → Media settings** to change automatic copies and storage limits. The optional media step in first setup uses the same per-app switches. Leaving them off requires no library permission. A file search matches names, apps and linked conversations.

## Sources

- **Notification preview** keeps supported, embedded JPEG previews for allowed notification sources. Each distinct image belongs to its notification. The latest one remains available through text updates. This path never opens an attachment URI or executes a notification action.
- **Import files** opens Android's local document picker. Select up to 32 files per import. Shares to Notrace require a temporary read grant and confirmation before reading. These explicit imports work independently of notification monitoring.
- **Automatic copies** start disabled. Enable notification access, choose a monitored application and select types under Media settings. Grant library access only if desired. Android 10–12 use the legacy read permission. Android 13+ has [separate media permissions](https://developer.android.com/training/data-storage/shared/media), including partial visual access on Android 14+. This path only accepts visible, published files with a matching owner package and an addition time after opt-in. MediaStore attribution can be unavailable. A missing or ambiguous owner prevents capture. A WebP file can be a regular image and OGG or Opus can be music.
- **Folder access** uses the [system directory picker](https://developer.android.com/training/data-storage/shared/documents-files) with read access to a selected visible directory in primary storage under `Android/media/<package>`. Only direct files modified after both folder and type opt-in are eligible. Select each required subfolder separately. Directory ownership is inferred from the chosen location. Another writer can place files there. This path covers documents, archives and other formats outside image, video and audio libraries. A provider or device can restrict folder selection.

The automatic paths work at app scope. They can include outgoing or unrelated files and files from excluded conversations. If this is unsuitable, leave the switches off and import individual files. Disable types, release folder access or stop monitoring the app to stop new copies. Disabling monitoring resets its file choices. Revoking listener access suspends automatic copies. Revoking library access leaves independent folder grants in effect.

## Timing and storage

With full access to a library on Android 11 or later, background checks use [MediaStore generations](https://developer.android.com/reference/android/provider/MediaStore#getGeneration(android.content.Context,%20java.lang.String)) per volume. A completed scan records the generation observed at its start. Changes to consent, a replaced library or a reset generation trigger a new check. Partial access, Android 10 and **Check now** use the post-consent time window. Folder checks remain limited to direct children of the selected directory.

Clearing the archive invalidates unfinished picker, share and automatic imports. It also resets the start time for future automatic copies. Gallery pages display 32 files and request one extra row to determine whether another page exists.

The native listener groups bursts and requests a check after four seconds. Android jobs check again for delayed downloads and about every 15 minutes while needed. Android can delay or stop jobs. A check attempts up to 24 new candidates. Use **Check now** to request another batch. No scan can guarantee a copy before a file disappears. Background restrictions, missing metadata, unselected media, unavailable files and low storage can prevent capture.

Files are deduplicated by content within a source app, with a separate scope per embedded notification and one for manual imports. External documents and archives are stored as bytes. The app never extracts or executes them. Images and animations have still previews. Audio and video playback depends on device codecs. Nearby notification suggestions require confirmation. Independent copies survive deletion of the original or linked notification. A notification preview expires with its parent. **Clear archive** deletes all archived files, including imports and favorites. It leaves original files and explicit exports untouched.

New copies use authenticated blocks with an Android Keystore key. Losing the key prevents recovery. The default limits are 64 MiB per file and 1 GiB for media payloads. Encryption and database overhead take additional space. The app pauses new copies at capacity. Age-based media cleanup is disabled by default and can protect favorites. A manual export writes an unencrypted file or a ZIP of the media contents to a user-selected destination. A ZIP excludes notification history, keys and settings. Media copies, file metadata and folder grants never enter dashboard sync.

## Protected and remote content

The archive has no messaging account session or remote story feed. It cannot retrieve undownloaded statuses or recover protected view-once items. Only visible files, user-granted streams and supported notification previews are available. No accessibility, screen capture, all-files access or private app directories are used.

An in-app story viewer would need a separate, optional account integration per service. The following limits apply to a future design.

- [Telegram active stories](https://core.telegram.org/method/stories.getAllStories) can be requested in a signed-in user session. A viewer must handle [view receipts](https://core.telegram.org/api/stories), expiration, deletion and [protected media](https://core.telegram.org/constructor/storyItem). Protected stories must not be copied. Follow the [client terms](https://core.telegram.org/api/terms). A separate session would require explicit authorization, revocation and secure local session storage.
- [WhatsApp Status](https://about.fb.com/news/2023/02/new-whatsapp-status-features/) uses an audience selected by the publisher. No documented consumer contact-status feed was identified. Business messaging delivery events do not provide one.
- Instagram's [IG user reference](https://developers.facebook.com/docs/graph-api/reference/shadow-ig-user) describes account-specific stories. Treat access to any other user's feed as unavailable unless an official endpoint and authorization explicitly support it.

## Synthetic checks

On an isolated Android 12+ emulator install the preview and the separate debug fixture. Allow Demo Inbox notifications, enable the preview's listener, select Demo Inbox and enable Photos under Media settings. Grant image access. After the clock advances one second launch the fixture with `--ez media true`. Check for a notification preview and a separately attributed PNG. Add `--ez share true` to exercise the confirmation prompt. Repeat after revoking access, verify that new automatic copies stop and check manual picker access independently. Test ZIP export only to a disposable local destination.
