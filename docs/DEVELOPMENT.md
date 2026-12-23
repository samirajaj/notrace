# Developer setup

Use Node 26.13, npm 12, JDK 17, Android SDK platform 37, build tools 37.0.0, platform-tools, NDK 28.2.13676358 and CMake 3.22.1. Set ANDROID_HOME and JAVA_HOME. Prefer a short Windows checkout path for CMake. Run `npm ci` and `npm run check` at the root. For an unlocked test device use `npm start` and `npm run android` in separate terminals. Debug uses Metro and a separate .debug application ID. Never use personal notifications for development.

From android run `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` or `.\gradlew.bat` with the same arguments in PowerShell. Check the wrapper digest against [Gradle releases](https://gradle.org/release-checksums/). The Android-only project uses selected files from the official community CLI template, with local signing defaults removed from release. Ignored .local includes no project inputs.

## Windows paths and variants

Keep GRADLE_USER_HOME short, for example a dedicated subfolder under the temporary directory. Ninja 1.10 can reject a React Native header when the absolute path exceeds 260 characters. After moving a cache, stale .ninja_deps can reference the previous path. Regenerate native build intermediates in a clean checkout. Do not modify global Windows long-path policy.

Run `./gradlew :app:assemblePreview` for a standalone, development-signed application without Metro. The preview shares the offline release manifest and adds .preview to the package. Use :app:assembleRelease for unsigned distribution input. Build tools 36.0.0 may also be installed by library subprojects. The template opts out of built-in Kotlin and the new Android Gradle DSL for plugin compatibility. Revisit those settings before upgrading to AGP 10.

## Integration checks

Use an isolated Android emulator containing no personal data. Build `:fixture:assembleDebug` and install the resulting Demo Inbox APK. Enable its notification permission in Android settings. Launch it before selecting it in Notrace and verify that the archive stays empty. Then select it, return home and launch it again. Four synthetic child records should appear. Repeating the launch updates the active keys. Open a record and verify that the original notifications remain active. Test favorites and search, revoke access, repeat the posts and check that the archive stays unchanged. The fixture is a separate package, excluded from distribution.

If Gradle has cached missing lint artifacts, check Google's Maven repository and use a fresh cache or `--refresh-dependencies`. During validation the default endpoint cached misses for 32.2.1. An untracked Gradle init script sourced the affected lint, IntelliJ, UAST and play-sdk-proto groups directly from Google's alternate official Maven URL `https://dl.google.com/android/maven2/`. No versions, artifact contents or lint checks were changed.
