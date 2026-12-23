# Developer setup

Use Node 26.13, npm 12, JDK 17, Android SDK platform 37, build tools 37.0.0, platform-tools, NDK 28.2.13676358 and CMake 3.22.1. Set ANDROID_HOME and JAVA_HOME. Prefer a short Windows checkout path for CMake. Run `npm ci` and `npm run check` at the root. For an unlocked test device use `npm start` and `npm run android` in separate terminals. Debug uses Metro and a separate .debug application ID. Never use personal notifications for development.

From android run `./gradlew :app:testDebugUnitTest :app:lintDebug :app:assembleDebug` or `.\gradlew.bat` with the same arguments in PowerShell. Check the wrapper digest against [Gradle releases](https://gradle.org/release-checksums/). The Android-only project uses selected files from the official community CLI template, with local signing defaults removed from release. Ignored .local includes no project inputs.
