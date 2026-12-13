# Élan — mobile app

Expo (React Native) app. Project notes, rules and decisions live in `../CLAUDE.md`; Expo-specific
rules in `AGENTS.md`.

```bash
npm install
npm run library          # exercise data + media into src/data/generated and assets/ex (needs Python, Pillow, ffmpeg)
npx expo run:android     # build, install on the emulator or phone, start Metro
npm test                 # plan, progression and swap rules
npm run typecheck
npx expo lint
```

Standalone APK for a phone (no computer needed to run it):

```bash
cd android && ./gradlew assembleRelease   # -> app/build/outputs/apk/release/app-release.apk
```

Exercise steps: [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (MIT).
Exercise pictures and animations © Gym visual (https://gymvisual.com/), used at 180×180 with attribution;
a licence is needed before any public release.
