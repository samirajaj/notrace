# Developer setup

Use Node 26.13, npm 12, JDK 17, Android SDK platform 37, build tools 37.0.0, platform-tools, NDK 28.2.13676358 and CMake 3.22.1. Set ANDROID_HOME and JAVA_HOME. Prefer a short Windows checkout path for CMake. Run `npm ci` and `npm run check` at the root. For an unlocked test device use `npm start` and `npm run android` in separate terminals. Debug uses Metro and a separate .debug application ID. Never use personal notifications for development.

From android run `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` or `.\gradlew.bat` with the same arguments in PowerShell. Check the wrapper digest against [Gradle releases](https://gradle.org/release-checksums/). The Android-only project uses selected files from the official community CLI template, with local signing defaults removed from release. Ignored .local includes no project inputs.

## Windows paths and variants

Keep GRADLE_USER_HOME short, for example a dedicated subfolder under the temporary directory. Ninja 1.10 can reject a React Native header when the absolute path exceeds 260 characters. After moving a cache, stale .ninja_deps can reference the previous path. Regenerate native build intermediates in a clean checkout. Do not modify global Windows long-path policy.

Run `./gradlew :app:assemblePreview` for a standalone, development-signed application without Metro. The preview shares the offline release manifest and adds .preview to the package. Use :app:assembleRelease for unsigned distribution input. Build tools 36.0.0 may also be installed by library subprojects. The template opts out of built-in Kotlin and the new Android Gradle DSL for plugin compatibility. Revisit those settings before upgrading to AGP 10.
