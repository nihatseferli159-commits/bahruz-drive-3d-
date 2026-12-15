# BAHRUZ DRIVE 3D

Playable 3D open-world driving simulator built with Three.js, React, TypeScript, and Express.

## Features
- **Expanded Open World (`1360m × 1360m`)**: Grounded Baku city avenues, highways, 5 pier-supported Caspian Canal bridges, roundabouts with obelisk monuments, zebra crosswalks, cycling 3D traffic intersections, Azpetrol fuel stations, speed cameras, parking challenges, and grounded mountain roads.
- **Intelligent Multi-Zone Pedestrians**: 22 articulated male and female pedestrians across parks, shopping streets, outdoor cafes, parking areas, `"POLİS"` plaza, and public squares that walk, chat, wave/admire your BMW & supercars, dodge reckless driving, and speak varied Azerbaijani lines—preserving all original female NPC, male NPC group, and police officer interactions.
- **6 Detailed Curved Vehicles + 3D Showroom**: BMW M4 Competition G82, BMW M5 CS, Mercedes-AMG GT R Pro, Nissan GT-R NISMO R35, Lamborghini Huracán EVO, and Porsche 911 GT3 with 8 metallic paint finishes and distinct engine audio profiles.
- **360° Free-Orbit Camera & Dynamic Systems**: Touch/mouse 360° camera orbit around the car with adjustable sensitivity (`0.4x–2.0x`) and instant center reset (`V`), day/sunset/night cycle, rain with wet road reflections, lane-aware AI traffic, police pursuit system, fuel management, GPS navigation, and local progress persistence.
- **Azerbaijani Audio & Offline Voice**: Enhanced WebAudio engine, brake hiss, tire skid, rain, and Baku city ambience; built-in Azerbaijani music + custom local MP3/Röya file player; plus automatic offline Azerbaijani voice synthesis fallback when offline or without an API key.

## Running Locally
1. Install dependencies:
   ```bash
   npm install
   ```
2. Optional voice TTS setup: copy `.env.example` to `.env` and set `GEMINI_API_KEY` if you want cloud Gemini Azerbaijani TTS announcements (all driving physics, WebAudio SFX, built-in music, and offline Azerbaijani speech fallback work without an API key).
3. Start the server:
   ```bash
   npm run dev
   ```
4. Open `http://localhost:3000` in Chrome, Edge, or Firefox with WebGL enabled.

## Playing on Android Chrome (16:9 Landscape)
1. Open the app URL in Android Chrome and rotate your phone to landscape (or tap **START** to automatically request fullscreen landscape mode).
2. Use the left-hand steering buttons (`◀` / `▶`) and right-hand pedals (`NITRO`, `BRK`, `GAS`), and drag across the open screen to orbit the 360° camera (tap the reset camera icon or press `V` to snap behind the car).
3. Tap **Garage** to switch between all 6 vehicles or customize metallic paint, **GPS** to navigate to landmarks/gas stations/parking zones, and **Player** to load local music files from your device or tune camera sensitivity.

## Android APK Project (Capacitor)
The pre-configured native Android Gradle project lives in `android/` (`com.bahruz.drive3d`, locked landscape fullscreen, custom launcher icons, 100% offline bundled assets). See [`ANDROID_APK_BUILD.md`](./ANDROID_APK_BUILD.md) for full debug & signed release APK instructions:
```bash
npm run cap:sync
```

## Production Build
```bash
npm run build
npm run start
```

