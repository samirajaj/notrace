<p align="center">
  <img src="assets/branding/app-icon.svg" width="104" alt="Notrace">
</p>

# Notrace

A private notification archive for Android. Choose the apps you want to remember, then search their saved previews without opening the original apps. Use it offline or pair it with your own private dashboard. No ads or analytics.

<p align="center">
  <img src="assets/screenshots/archive.png" width="30%" alt="Light archive showing four synthetic notifications">
  <img src="assets/screenshots/arabic.png" width="30%" alt="Dark archive in Arabic with a favorite">
  <img src="assets/screenshots/detail.png" width="30%" alt="Local saved preview with timestamps and favorite controls">
</p>

Android screenshots use the separate Demo Inbox emulator fixture. All names and messages are synthetic.

## What you can do

- Choose launcher-visible applications. Monitoring starts empty.
- Read previews grouped by date. Search text, filter by app or time, and save favorites.
- Inspect available conversation fields, messages, timestamps and supported inline pictures.
- See counts by app, recent daily activity and local storage usage.
- Keep entries indefinitely or expire them after 7, 30 or 90 days. Delete an entry or clear the archive.
- Switch between English and Arabic, including RTL layouts, and use light, dark or system appearance.

## Install and start

Requires Android 8.1 (API 27) or later. The current build targets API 37.

1. Download the [signed Android APK](https://github.com/samirajaj/notrace/releases/download/v0.2.0/Notrace-0.2.0.apk) and its [SHA-256 checksum](https://github.com/samirajaj/notrace/releases/download/v0.2.0/Notrace-0.2.0.apk.sha256) for [v0.2.0](https://github.com/samirajaj/notrace/releases/tag/v0.2.0). Verify the file digest and compare the [signing certificate fingerprint](docs/RELEASE.md#sign-on-a-trusted-machine) against a trusted record.
2. Open the APK on your device. Allow installation from that source only if you trust it. The separately identified preview is for testing. Unsigned APKs cannot be installed.
3. Read the access explanation, tap **Open notification access** and enable Notrace in Android settings. Return to the app and choose the apps to archive. If device policy blocks access, capture stays unavailable.
4. To stop, switch off an app or revoke notification access in Android settings. Existing records remain until deleted or expired.

## Private dashboard

<p align="center">
  <img src="assets/screenshots/dashboard.png" width="73%" alt="English desktop dashboard with app filters and synthetic previews">
  <img src="assets/screenshots/dashboard-ar.png" width="21%" alt="Arabic phone layout with dark appearance and synthetic previews">
</p>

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
2. On Android open **Settings → Cloud sync → Pair phone**. Enter that HTTPS address and the single-use code within five minutes. Optionally include existing records. Review the destination and confirm.
3. Search by date, app or text, star a preview or delete it. Changes apply to the paired archive at the next sync. Use **Sync now** to request a refresh. The first page refreshes every 20 seconds while visible.
4. Disconnect on the phone to stop transfers. To revoke its token and remove the server copy, choose **Unlink & erase cloud copy** on the website. This preserves the phone's local history.

For a local preview on an isolated Android test device, run `adb reverse tcp:8787 tcp:8787` and use `http://127.0.0.1:8787` in the preview app. Use synthetic data only. The production APK requires HTTPS.

## Privacy and limitations

Android grants broad notification access. Notrace checks the selected package before saving content. Cloud sync is disabled until you pair. The server can read synced app labels and packages, titles, preview text, times and favorites. Pictures and structured message history remain local. Use only a host you trust. Captured data is stored in private SQLite tables and files with backup exclusions. The published 0.2.0 APK has no app lock. The 0.3.0 preview offers optional device authentication when returning to the archive. SQLite has no additional passphrase. Anyone able to use the unlocked device and app may read the archive. Copying text transfers it to the system clipboard.

Opening a record does not launch a source activity, invoke an action or cancel the source notification. The archive cannot recover hidden text, deleted history or unavailable attachments. Android may redact sensitive information, restrict work profiles or delay the listener. Force-stop and process interruptions can create gaps. Retention runs during use and capture, including favorites. See [privacy details](docs/SECURITY_AND_PRIVACY.md).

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

## Author

Samir Ajaj · [GitHub](https://github.com/samirajaj) · [Portfolio](https://samirajaj.me)
