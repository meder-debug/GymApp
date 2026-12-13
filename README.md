# Élan

**A gym companion for Android that knows the machines, adapts to your week and never asks for an account.**

Élan builds a training plan from a short questionnaire, tells you what weight to lift and why, shows
every exercise *and every machine* with a picture, and tracks your food against your targets.
Everything stays on the phone and works offline. No ads, no subscription, no sign-up.
English and French; the app follows the phone's language.

> Made for beginners: if you don't know what a "pec deck" or a "V-handle" is, Élan shows you
> what it looks like and where to find it in the gym.

---

## Features

### A plan that fits you
- **Setup in 5 steps**: goal (muscle, strength, fat loss, both, general fitness), 2–6 days a week,
  experience, where you train (gym, dumbbells at home, no equipment), joints to protect (knees, lower
  back, shoulders, wrists), and body data for calorie and protein targets.
- **The split follows your days**: full body, upper/lower, push/pull/legs, or a mix.
- **Your gym, your machines**: untick the machines your gym doesn't have, leave out floor exercises
  (no mats) or jumping. The plan and the swaps respect it.
- **Extras take turns**: the main lifts stay, the last slots rotate, so you use the whole gym over time.

### A week that adapts, not a strict schedule
- Skipping a day loses nothing. Any day can be a training day, and any workout can be picked on Today.
- The week re-plans around the days you actually train and learns your usual days.
- After three weeks above or below the plan, Élan offers to change the number of days.

### In the gym
- **The weight to use** for each exercise, and why: +2.5 kg, same, or a lighter deload week
  (double progression).
- **Set logger** with what you did last time, a rest timer (−15 s / +15 s / skip) and beeps for the
  last 3 seconds. The screen stays on.
- **Voice coach** (on-device, offline): reads the steps, paces your reps and guides the warm-up.
- **"Machine taken? Swap"**: alternatives for the same muscle on other equipment, or do it later.
- **Guided warm-up and cool-down**, built from that day's exercises, with timers and "switch sides".

### Learn the gym
- **Exercise library by muscle or by machine**, with looping animations (and 0.5× slow motion), steps,
  common mistakes and tempo.
- **"Find it in the gym"** descriptions for 30 machines.
- **Handles and bars guide**: the long bar, V-handle, rope, ankle strap... what each one is for, how
  to clip it on, and which exercises use it.

### Food log
- Calories, protein, carbs and fat for the day, against targets computed from your body data.
- Search 3,000+ generic foods offline (Ciqual), home-cooked Moroccan dishes, and packaged foods online
  (Open Food Facts), or **scan a barcode**.
- Recent foods, "Same as yesterday", your own foods, and a 7-day calorie chart.

### Progress and your data
- Body weight chart, strength gains, workouts done vs planned, sets per muscle, recent workouts.
- **Backup and restore** to a JSON file through the share sheet (Drive, email...).

---

## Build it

You'll need **Node 20+**, the **Android SDK** with **JDK 17** (Android Studio installs both), and for
the exercise media **Python 3** with **Pillow** and **ffmpeg** on the PATH.

```bash
git clone https://github.com/meder-debug/GymApp.git
cd GymApp/mobile
npm install
npm run library          # downloads the exercise data + animations into assets/ex (see the note below)
npx expo run:android     # builds and installs on an emulator or a connected phone
```

A standalone APK that runs without a computer:

```bash
cd android
./gradlew assembleRelease          # Windows: gradlew.bat assembleRelease
# -> android/app/build/outputs/apk/release/app-release.apk
```

It is signed with the Android debug key: fine to install on your own phone, not for the Play Store.

Checks:

```bash
npm test             # the plan, progression, schedule, swap and warm-up rules
npm run typecheck
```

> **About the animations.** The exercise pictures and animations are © Gym Visual and are **not in
> this repository**. `npm run library` fetches them from
> [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), whose permission covers that
> repository only. You may use them to build the app for yourself. **To publish an app built from
> this code, get your own licence from [Gym Visual](https://gymvisual.com/) or replace the media**
> (the app shows an empty frame where a picture is missing).

---

## How it's made

- **Expo SDK 57** (React Native 0.86, React Compiler) + **TypeScript**, Expo Router.
- **expo-sqlite** for all data, **expo-speech** for the voice coach, **expo-video** for the
  animations, **expo-camera** for the barcode scanner.
- The plan is **deterministic, no AI**: plain rules you can read and test in `mobile/src/plan/`.

```
mobile/
  src/app/          screens (Today, Plan, Exercises, Food, Progress, the workout, setup, settings...)
  src/plan/         plan, progression, swaps, warm-up/cool-down, the adaptive week (+ tests)
  src/food/         food search, macros, Open Food Facts
  src/db/           SQLite schema, migrations, queries, backup
  src/i18n/         every English and French string
  content/          hand-written content: machines, handles and bars, curated exercises, dishes
  scripts/          build the exercise library, the food list and the icons
```

The full rules (how the split, the week, the progression and the calorie targets are computed) are
written down in [`CLAUDE.md`](CLAUDE.md).

---

## Contributing

Issues and pull requests are welcome: bug reports, translations, better exercise steps, new
machines, or open-licensed animations to replace the Gym Visual ones. Run `npm test` and
`npm run typecheck` before sending a change.

## Licence

The code and hand-written content are under the [MIT licence](LICENSE).

Third-party content keeps its own licence: exercise data from
[exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) (MIT), food values from
[Ciqual](https://ciqual.anses.fr/) (ANSES, Licence Ouverte), packaged foods from
[Open Food Facts](https://world.openfoodfacts.org/) (ODbL), Barlow fonts (SIL OFL), and the exercise
media © [Gym Visual](https://gymvisual.com/), not included. Details in
[`THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md).

Élan gives general fitness and nutrition guidance, not medical advice. Check with a doctor before
starting a new training or diet plan, especially with an injury or a health condition.
