# Élan

A gym companion for Android: a personal training plan that adapts to the days you actually train,
an exercise library you can browse by muscle **or by machine** (with a picture of every machine), a set
logger with rest timer and voice coach, guided warm-up and cool-down, progress charts and a food log.
English and French. No account, no ads: all data stays on the phone and it works offline.

Built with Expo (React Native) and TypeScript.

## Build it

```bash
cd mobile
npm install
npm run library          # exercise data + media into assets/ex (needs Python 3, Pillow, ffmpeg)
npx expo run:android     # build, install on an emulator or phone, start Metro
npm test                 # plan, progression, schedule and swap rules
```

More in [`mobile/README.md`](mobile/README.md). The plan rules and design decisions are in
[`CLAUDE.md`](CLAUDE.md).

## Licence

The code is under the [MIT licence](LICENSE). The exercise pictures and animations are **not**: they are
© Gym Visual, are not in this repository, and need their own licence for any published app. See
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) for every third-party source.
