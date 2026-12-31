# Developer setup

Use Node 26.13, npm 12, JDK 17, Android SDK platform 37, build tools 37.0.0, platform-tools, NDK 28.2.13676358 and CMake 3.22.1. Set ANDROID_HOME and JAVA_HOME. Prefer a short Windows checkout path for CMake. Run `npm ci` and `npm run check` at the root. For an unlocked test device use `npm start` and `npm run android` in separate terminals. Debug uses Metro and a separate .debug application ID. Never use personal notifications for development.

From android run `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` or `.\gradlew.bat` with the same arguments in PowerShell. Check the wrapper digest against [Gradle releases](https://gradle.org/release-checksums/). The Android app uses selected files from the official community CLI template, with local signing defaults removed from release. Ignored .local includes no project inputs.

## Dashboard checks and packaging

Run `docker build --target tests -f cloud/Dockerfile .` to test the server in the pinned runtime image. Root `npm run check` includes the cloud TypeScript check, formatting and Node tests. Run `node scripts/package-dashboard.mjs` at the root to build a deployment ZIP in `dist` from the current Git commit. The package contains the runtime source, the icons referenced by the dashboard, branding and Compose configuration. Extract into a new directory and follow the [dashboard setup](../README.md#private-dashboard). On upgrades preserve the Compose project and named volumes. Keep backups outside the repository.

## Windows paths and variants

Keep GRADLE_USER_HOME short, for example a dedicated subfolder under the temporary directory. Ninja 1.10 can reject a React Native header when the absolute path exceeds 260 characters. After moving a cache, stale .ninja_deps can reference the previous path. Regenerate native build intermediates in a clean checkout. Do not modify global Windows long-path policy.

Run `./gradlew :app:assemblePreview` for a standalone, development-signed application without Metro. The preview adds .preview to the package and permits the loopback test address described in the README. Use :app:assembleRelease for unsigned distribution input. Build tools 36.0.0 may also be installed by library subprojects. The template opts out of built-in Kotlin and the new Android Gradle DSL for plugin compatibility. Revisit those settings before upgrading to AGP 10.

## Integration checks

Use an isolated Android emulator containing no personal data. Build `:fixture:assembleDebug` and install the resulting Demo Inbox APK. Enable its notification permission in Android settings. Launch it before selecting it in Notrace and verify that the archive stays empty. Then select it, return home and launch it again. Four synthetic child records should appear. Repeating the launch updates the active keys. Open a record and verify that the original notifications remain active. Test favorites and search, revoke access, repeat the posts and check that the archive stays unchanged. The fixture is a separate package, excluded from distribution.

Launch the fixture with `--ez history true` to deliver 50 messages in three overlapping updates. On API 28 and later, use `--ez inbox true` for two direct conversations and a group with synthetic sender portraits. Verify that opening a thread leaves the unread count unchanged by default. Include history and icons only when pairing with an isolated test dashboard. Check that unlinking removes hosted rows and thumbnails without deleting the local archive.

If Gradle has cached missing lint artifacts, check Google's Maven repository and use a fresh cache or `--refresh-dependencies`. During validation the default endpoint cached misses for 32.2.1. An untracked Gradle init script sourced the affected lint, IntelliJ, UAST and play-sdk-proto groups directly from Google's alternate official Maven URL `https://dl.google.com/android/maven2/`. No versions, artifact contents or lint checks were changed.

## Synthetic archive measurement

Install the debug app and its Android test APK on an isolated emulator. Run the same archive workload on each build with a consistent emulator configuration, after other builds have finished.

```sh
adb shell am instrument -w -e profileArchive yes -e class me.samirajaj.notrace.ArchiveLoadTest me.samirajaj.notrace.debug.test/androidx.test.runner.AndroidJUnitRunner
```

The test seeds a separate database with 10,000 synthetic notifications in 250 threads and 10,000 media metadata rows. It checks totals and bounded pages, warms each query and reports median elapsed and thread CPU times across five trials in microseconds. The quota and media state measurements run 100 and 10 operations per trial respectively. The two PSS readings cover the test process in KiB. File decoding, network activity and battery life require separate measurements.
