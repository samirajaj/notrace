# Changelog

## [0.6.0](https://github.com/samirajaj/notrace/releases/tag/v0.6.0) · 2027-01-02

- Recognize Notrace by the new message and archive icon on the Android launcher, launch screen, setup screens, inbox and web dashboard.
- Review notification access, selected apps, optional media types and background restrictions during first setup. Existing installations retain their choices.
- Switch between Inbox, Media, Saved and Activity without losing the inbox filter or the current media and saved searches.
- Track storage usage as files change. Skip unchanged media libraries during eligible automatic scans and cancel pending imports when the archive is cleared.
- Keep successive embedded notification pictures, including Android 12 bitmap picture icons, through text-only updates.
- Import local files from the system picker or confirm a share. Opt into new shared files separately for each monitored app and file type.
- Browse media by source, type, age, favorite or conversation. Review suggested notification links, play supported audio and video, export individual files or create a ZIP.
- Encrypt new media copies on the device. Configure file limits, archive capacity and age-based cleanup separately from notification retention. Media files stay out of dashboard sync.

## [0.5.1](https://github.com/samirajaj/notrace/releases/tag/v0.5.1) · 2026-12-30

- Keep the selected tab rounded when switching between Inbox, Saved and Activity. Keep navigation at the bottom while Activity loads.
- Retry a disconnected notification listener automatically while access remains granted. Preserve selected apps and stop retrying if access is revoked.
- Report Android background restrictions separately and offer battery guidance for Redmi, Xiaomi and Galaxy devices in English and Arabic.
- Build an Android App Bundle for store review and check packaged APK permissions in CI and before local signing.

## [0.5.0](https://github.com/samirajaj/notrace/releases/tag/v0.5.0) · 2026-12-26

- Set up notification access with illustrated English and Arabic instructions. Open optional help when Android restricts the switch.
- Check saving status in Settings, including the number of selected apps and the last saved notification time. Retry a delayed connection without leaving the app.
- Show a single inbox prompt when action is needed. Keep conversations and search results clear of setup prompts.
- Keep guidance readable with enlarged text and landscape navigation.
- The self-hosted dashboard now includes responsive navigation, icon tooltips, a dedicated activity view and clearer pairing controls.

## [0.4.0](https://github.com/samirajaj/notrace/releases/tag/v0.4.0) · 2026-12-26

- Browse recent conversations or group them by app. Collapse sections, hide previews and search directly from the inbox.
- Open a matching message in context and load earlier history. Use the conversation menu to pin, pause, jump to a date or confirm a manual read.
- Hold an action icon to see its name. Separate message bookmarks, notification favorites, copying and folder actions in the detail toolbar.
- Navigate between Inbox, Saved and Activity. Manage appearance, privacy, retention and optional cloud pairing from Settings.

## [0.3.0](https://github.com/samirajaj/notrace/releases/tag/v0.3.0) · 2026-12-24

- Open a conversation inbox with app icons, available sender portraits, a latest preview and an unread count. New messages start unread. Mark them manually or opt in to marking visible messages on the phone.
- Preserve overlapping message windows and load older archive pages while reading. Review message timestamps, available notification fields and per-app activity.
- Track seven days of activity, saved images, database size and available space.

- Browse individual saved messages, pin conversations and search by sender, content, date or application. Search recognizes Arabic spelling and digit variants.
- Long-press an item to select multiple messages, copy text or add items to personal folders. Saving a message is local. Deleting its notification also deletes all attached messages.
- Choose compact rows, larger text, hidden previews, optional device authentication and per-app retention. Automatic categories are estimates and can be disabled.
- Filter the private dashboard by date range and content and choose chronological or relevance order. The new dashboard supports conversations, manual reading and storage statistics. Uploading individual messages and thumbnails requires a separate choice during pairing. Existing connections stay preview-only. Folders remain local.

## [0.2.0](https://github.com/samirajaj/notrace/releases/tag/v0.2.0) · 2026-12-24

First public Android release. Includes the original offline archive, English and Arabic interfaces, and the optional self-hosted dashboard.

- Add a self-hosted dashboard in Arabic and English with private access, search, filtering and phone management.
- Pair explicitly to sync future text previews. Including the existing archive is optional. Pictures stay local.
- Queue offline edits, synchronize favorites and deletion, and preserve local records when unlinking a phone.
- Add Android internet and network-state permissions and permission to persist scheduled jobs across reboots. Offline use remains available.

## 0.1.0 · Internal preview

- Archive previews from selected Android apps in local SQLite with opt-in notification access.
- Search by text, application and date. Review saved previews, mark favorites and manage retention.
- View local activity and storage usage in English or Arabic with system, light and dark themes.
- Build an offline development preview and a separate unsigned release input. Official distribution requires a verified owner signature.

Capture starts with new notifications. Older Android versions may expose fewer message fields. Sensitive previews can be redacted, and background restrictions may interrupt delivery.
