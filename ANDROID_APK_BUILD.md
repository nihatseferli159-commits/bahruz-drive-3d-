# BAHRUZ DRIVE 3D — Android APK Build Guide

The Capacitor Android project (`android/`) is pre-configured for **BAHRUZ DRIVE 3D** (`com.bahruz.drive3d`) with:
- Locked `sensorLandscape` 16:9 orientation & sticky immersive fullscreen (`MainActivity.java`)
- Keep-screen-on & edge-to-edge display cutout support
- Custom launcher icons (`mipmap-*`) and dark motorsport splash screens (`drawable-*`)
- 100% locally bundled Vite web assets (`android/app/src/main/assets/public/`) with zero external CDN dependencies
- Offline Azerbaijani voice fallback (Web Speech API + WebAudio formant cadence) alongside offline WebAudio engine, brake, tire, rain, and built-in music playback

## 1. Prerequisites (Local Machine)
Install the following tools on your Windows, macOS, or Linux machine (note: Java / Android SDK are not included in cloud browser sandboxes):
1. **Node.js 20+** and **npm**
2. **Java Development Kit (JDK 17)** (recommended by Android Gradle Plugin 8.x / Capacitor 7)
3. **Android Studio** (or Android SDK Command-Line Tools with **Android SDK Platform 35** and **Build-Tools 35.0.0**)
4. Set `ANDROID_HOME` (for example `~/Android/Sdk` on Linux/macOS or `%LOCALAPPDATA%\Android\Sdk` on Windows) and ensure `adb` is in `PATH`.

## 2. Sync Latest Web Changes into Android
Whenever you edit game code in `src/`, rebuild `dist/` and sync it into `android/app/src/main/assets/public/`:

```bash
npm install
npm run cap:sync
```

(`cap:sync` runs `npm run build && npx cap sync android`.)

## 3. Build a Debug APK (Quick Testing on Your Phone)
From the project root:

```bash
cd android
./gradlew assembleDebug
```

On Windows PowerShell/CMD:
```bat
cd android
gradlew.bat assembleDebug
```

Output APK location:
`android/app/build/outputs/apk/debug/app-debug.apk`

Install directly onto a USB-connected Android phone (with USB Debugging enabled):
```bash
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

## 4. Build a Signed Release APK
1. Generate an upload/signing keystore once (keep `bahruz-release.keystore` private and backed up — never commit it):
   ```bash
   keytool -genkey -v -keystore bahruz-release.keystore -alias bahruzdrive \
     -keyalg RSA -keysize 2048 -validity 10000
   ```
2. Open `android/` in **Android Studio** -> **Build > Generate Signed Bundle / APK... > APK**, choose `bahruz-release.keystore`, select `release`, and build.
   Or run `./gradlew assembleRelease` after configuring `signingConfigs.release` in `android/app/build.gradle`.
3. Signed APK output:
   `android/app/build/outputs/apk/release/app-release.apk`

## 5. Future Game Updates (Preserving App Identity)
- Keep `appId` in `capacitor.config.json` and `applicationId` in `android/app/build.gradle` set to `com.bahruz.drive3d`.
- Before publishing a new version, increment `versionCode` (e.g., `2`, `3`, ...) and `versionName` (e.g., `"1.1"`, `"1.2"`, ...) in `android/app/build.gradle`.
- Run `npm run cap:sync`, then rebuild using the same release keystore so Android updates the installed app in place without losing player garage/progress data.
