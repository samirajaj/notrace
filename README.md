<p align="center">
  <img src="assets/branding/app-icon.svg" width="104" height="104" alt="">
</p>
<h1 align="center">Notrace</h1>
<p align="center">
  A searchable archive for your Android notifications and media.<br>
  Offline by default. No ads or analytics.
</p>
<p align="center">
  <a href="https://github.com/samirajaj/notrace/releases/download/v0.6.0/Notrace-0.6.0.apk"><strong>Download Android APK</strong></a> ·
  <a href="https://github.com/samirajaj/notrace/releases/download/v0.6.0/Notrace-0.6.0.apk.sha256">SHA-256</a> ·
  <a href="https://github.com/samirajaj/notrace/releases/tag/v0.6.0">Release notes</a> ·
  <a href="README.ar.md" lang="ar">الدليل العربي</a>
</p>
<p align="center">
  <a href="https://github.com/samirajaj/notrace/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/samirajaj/notrace?color=5929e7"></a>
  <a href="#install-and-start"><img alt="Android 8.1 or later" src="https://img.shields.io/badge/Android-8.1%2B-187965"></a>
  <a href="https://github.com/samirajaj/notrace/actions/workflows/android.yml"><img alt="Android checks" src="https://github.com/samirajaj/notrace/actions/workflows/android.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-514780"></a>
</p>

<p align="center">
  <img src="assets/screenshots/archive.png" width="30%" alt="English inbox with conversations, app icons and unread counts">
  <img src="assets/screenshots/media.png" width="30%" alt="Local media gallery and import controls">
  <img src="assets/screenshots/arabic.png" width="30%" alt="Arabic inbox in dark mode">
</p>

Choose which apps to save, then find a message by sender, text or date. Import files from the Android picker or enable automatic copies for specific apps and file types. The optional [private dashboard](#private-dashboard) syncs selected notification data. Your media library stays on the phone.

Screenshots use synthetic conversations and files. [First setup](assets/screenshots/setup.png) · [Conversation](assets/screenshots/detail.png) · [Activity](assets/screenshots/activity.png)

## What you can do

- Choose launcher-visible applications. Monitoring starts empty.
- Open the inbox to see one row per identified conversation or alert channel, with the latest message, available portrait and unread count. Tap a row to read messages by date or search inside it.
- Use the inbox filter to group conversations by app or open the chronological archive. Hold an action icon to see its name. Open a message result to read it in context.
- Opening a thread leaves it unread by default. Change one item from its details or confirm **Mark all as read**. **Settings → Privacy → Mark visible messages as read** is optional. These controls affect only Notrace.
- Pin conversations, pause capture for a chat, save messages to folders or open the chronological archive. Search by sender, content, application or date range in Arabic or English.
- Inspect available conversation fields, messages, timestamps and supported inline pictures.
- Use **Media** in the bottom bar to import files, review attachments and export local copies. Open **Settings → Media settings** to configure automatic copies. See [media access and limits](docs/MEDIA.md).
- See seven days of activity, notification and message counts, unread totals, thumbnail and picture usage and free space.
- Set default and per-app retention, hide previews, enable device authentication and optionally expire recognized verification codes.
- Switch between English and Arabic, including RTL layouts, and use light, dark or system appearance.

## Install and start

Requires Android 8.1 (API 27) or later. The current build targets API 37.

1. Download the [signed Android APK](https://github.com/samirajaj/notrace/releases/download/v0.6.0/Notrace-0.6.0.apk) and its [SHA-256 checksum](https://github.com/samirajaj/notrace/releases/download/v0.6.0/Notrace-0.6.0.apk.sha256) for [v0.6.0](https://github.com/samirajaj/notrace/releases/tag/v0.6.0). Verify the file digest and compare the [signing certificate fingerprint](docs/RELEASE.md#sign-on-a-trusted-machine) against a trusted record.
2. Open the verified APK on your device. **Updating from a previous official version?** Choose **Update** to keep your archive and selected apps. Uninstalling erases the local archive. Check **Settings → Notification saving** after the update. If saving is on, setup is complete.
3. Tap **Set up saving** and review what Android shares. Open notification access, enable Notrace and return to choose apps. Review the optional media step and check that saving is on. To skip setup, tap **Maybe later**.
4. If the switch is unavailable, tap **Is the switch unavailable?** for help with [Android restricted settings](https://support.google.com/android/answer/12623953). Only proceed if you trust the installation. Device policies can prevent access.
5. Check **Settings → Notification saving** for connection status and the last saved notification time. To stop saving, deselect an app or revoke access. Existing records remain until deleted or expired.

### If installation or saving stops

Android controls **Allow restricted settings**, **Notification access** and background battery limits separately. Notrace keeps your app choices and requests reconnection only while notification access is granted. It cannot grant permissions or override a device policy.

- **Installation blocked.** Keep security protections enabled. [Samsung Auto Blocker](https://www.samsung.com/us/support/answer/ANS10003636/) can block apps from outside trusted stores. [Play Protect](https://developers.google.com/android/play-protect/warning-dev-guidance) can restrict downloaded APKs with notification access in some regions. If a warning appears, stop and report its wording, download source, phone model and Android version. Omit private notification content.
- **Access is on but delivery stops.** Notrace retries a disconnected listener automatically. Open **Settings → Notification saving** to check the connection and last saved time. Use **Try again** if needed. If Android revoked access, only you can grant it again. Your selected apps stay saved.
- **Saving stops after locking the phone.** Review **Saving in the background** in the same panel. On Redmi, check [background autostart](https://www.mi.com/global/support/faq/details/KA-497677/) and the app's [battery settings](https://www.mi.com/sg/support/faq/details/KA-538010/). On Galaxy, check [sleeping apps](https://www.samsung.com/us/support/galaxy-battery/optimization/). Menu names vary. Allowing extra background activity may increase battery use.

## Private dashboard

<p align="center">
  <img src="assets/screenshots/dashboard.png" width="73%" alt="Desktop inbox with app badges and a sample group conversation">
  <img src="assets/screenshots/dashboard-ar.png" width="21%" alt="Sample Arabic conversation in the mobile dashboard in dark mode">
</p>

Hover over an action, focus it with the keyboard or press and hold on a touchscreen to see its label. On small screens, open **Apps and settings** in the bottom bar for linked phones, language, appearance and sign out. Both dashboard screenshots use synthetic data.

The optional single-owner website and API run in one Docker container with SQLite. A second container handles public HTTPS when enabled. The Android listener stays on the phone.

```sh
docker compose up --build --wait
docker compose exec -T archive cat /vault/owner-key
```

Open [localhost:8787](http://localhost:8787) on this computer. Read the generated owner key only in a private terminal and save it in a password manager. Never paste it into the phone, a ticket or a repository. The local address does not reach other devices.

For access away from home, point a dedicated DNS name at a trusted Docker host with persistent, encrypted storage. Allow inbound TCP 80 and 443. On that host, set `NOTRACE_DOMAIN` to the hostname alone in a private `.env` file, then run the following with a current Docker Compose v2 that supports `!reset`.

```sh
docker compose -f compose.yaml -f compose.https.yaml up --build --wait
docker compose -f compose.yaml -f compose.https.yaml exec -T archive cat /vault/owner-key
```

Use the same two files for subsequent operations on that host. Caddy handles TLS and forwards requests to the internal archive. Each host starts with its own archive and owner key. Keep the data, owner and TLS volumes. For a minimal deployment archive, see [packaging](docs/DEVELOPMENT.md#dashboard-checks-and-packaging). Use `docker compose stop` to pause a local stack. Removing volumes erases data.

1. Sign in at the configured HTTPS address. In **Linked phones**, choose **Pair a phone**.
2. On Android open **Settings → Cloud sync → Pair phone**. Enter that HTTPS address and the single-use code within five minutes. Choose whether to include existing records. **Include message history and icons** separately enables individual messages and small images. Review the destination and confirm.
3. Choose **Inbox** for conversations or **Activity** for storage and counts. In **All notifications**, open the filter icon next to search to change the sort order, content type or dates. Select an app to narrow the archive. Notification favorites and deletions sync both ways. Reading status stays independent on each device. Use **Sync now** to request a refresh.
4. Disconnect on the phone to stop transfers. To revoke its token and remove the server copy, open **Linked phones**, select the trash icon beside the phone and confirm **Unlink & erase cloud copy**. This preserves the phone's local history.

When upgrading, rebuild the dashboard with the same Compose project and volumes. Existing links keep their original permissions. To add detailed sync, disconnect and pair again after the dashboard upgrade. Use **Unlink & erase cloud copy** only if you want to delete the old hosted copy. Include saved notifications on the new link if you want to upload earlier records.

For a local preview on an isolated Android test device, run `adb reverse tcp:8787 tcp:8787` and use `http://127.0.0.1:8787` in the preview app. Use synthetic data only. The production APK requires HTTPS.

## Privacy and limitations

New media copies use an Android Keystore key. Files exported to a folder or ZIP are unencrypted. Automatic copying requires opt-in and Android access. It can include outgoing files from the selected app. Protected view-once items and remote stories that have not been downloaded are unavailable. See [sources and limits](docs/MEDIA.md).

Android grants broad notification access. Notrace checks the selected package before saving content. Cloud sync is disabled until you pair. The server can read synced app labels and packages, titles, preview text, times and favorites. With detailed sync enabled, the server also receives individual messages, sender names, initial read status, conversation identifiers and thumbnails. Full-size attachments and folders stay local. The server has access to the uploaded content. Use only a host you trust. Captured data is stored in private SQLite tables and files with backup exclusions. Device authentication on return is optional. SQLite has no additional passphrase. Anyone able to use the unlocked device and app may read the archive. Copying text transfers it to the system clipboard.

Opening a record does not launch a source activity, invoke an action or cancel the source notification. Conversation grouping uses app-provided identifiers when available. Without them, new notifications can appear as separate threads to avoid combining different people with the same name. The archive cannot recover hidden text, deleted history or unavailable attachments. Android may redact sensitive information, restrict work profiles or delay the listener. Force-stop and process interruptions can create gaps. Retention runs during use and capture, including favorites. See [privacy details](docs/SECURITY_AND_PRIVACY.md).

## Build locally

Use Node 26.13, npm, JDK 17 and the Android SDK, NDK and CMake listed in [development setup](docs/DEVELOPMENT.md).

```sh
npm ci
npm run check
cd android
./gradlew :app:testDebugUnitTest :app:lintDebug :app:assemblePreview
```

Use `gradlew.bat` in Windows PowerShell. The standalone test APK is in `android/app/build/outputs/apk/preview/`. Run `:app:connectedDebugAndroidTest` on an isolated emulator. See the [release procedure](docs/RELEASE.md) for signing and checksums.

React Native and strict TypeScript handle the interface. Kotlin owns the Android listener, serialized SQLite writes and a Codegen module. Capture does not require an open JavaScript interface. Explore the [architecture](docs/ARCHITECTURE.md), [schema](docs/DATABASE.md), [roadmap](docs/ROADMAP.md) and [changes](CHANGELOG.md).

## Contribute

[Report a bug](https://github.com/samirajaj/notrace/issues/new?template=bug_report.yml) · [Request a feature](https://github.com/samirajaj/notrace/issues/new?template=feature_request.yml) · [Ask a question](https://github.com/samirajaj/notrace/discussions/categories/q-a)

English and Arabic contributions are welcome. Read the [contribution guide](.github/CONTRIBUTING.md) and [community guidelines](.github/CODE_OF_CONDUCT.md) to get started.

Use fictional notifications in public examples. [Report security issues privately](.github/SECURITY.md).

## License

Notrace is available under the [MIT License](LICENSE). Keep the copyright and license notice with copies of the software. Third-party components retain their respective licenses.

## Author

Samir Ajaj · [GitHub](https://github.com/samirajaj) · [Portfolio](https://samirajaj.me)
