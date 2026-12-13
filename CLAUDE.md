# Élan (working name; repo folder: GymApp)

A personal gym companion for Android. It may go public later on the Play Store. No ads, no
subscription, no account. The owner is new to the gym (goal: lose fat while building muscle) and **does not write code**: Claude builds it, the owner tests it on the emulator and their phone.
This project has nothing to do with EtheleaOS. Keep the two apart.

## Decisions (owner, 2026-10-05)
- **Name: Élan** (same word in English and French: drive, momentum). Easy to change: `name` in
  `mobile/app.json` and the "Élan" strings. Android package `com.gymapp.elan` (change it before the first
  Play Store upload, never after).
- **Fat-loss card kept** (kcal / protein / steps), on the Plan screen.
- **English and French.** The language follows the phone; Settings can force one. French uses "tu".
- **Warm-up and cool-down (owner, 2026-10-06):** asked in setup (step 5 of 5) and, for profiles made
  before, once on Today; Settings can switch each one off. Up to 3 short moves before, up to 3 stretches after.
- **The plan adapts to the user (owner, 2026-10-14: "now the plan looks like a strict do or die plan"):**
  skipping a day loses nothing, any day can be a training day, any workout can be picked on Today, the
  week re-plans around the days actually trained and learns the usual ones. No guilt wording ("missed").
- **Use more of the gym (owner, 2026-11-06, after a week of training: "some machines I never touched",
  "the gym has no mats", "I don't know what the V shape is for"):** the last slots of each workout take
  turns, the user can untick machines their gym lacks and leave out floor moves and jumping, and a guide
  explains the cable handles and bars. The owner's gym has: arm curl, arm extension,
  assisted chin-up/dip, adjustable chest press, pec deck, butterfly, chest press, shoulder trainer, shoulder
  press, pulldown, adductor, leg press; no mats. Confirmed by the owner: "shoulder trainer" = the lateral
  raise machine; "adjustable chest press" = plate-loaded lever arms over a bench whose back tilts (flat /
  incline, leg rollers for decline). No dataset animation shows that exact machine: its card
  (`adjustable-chest-press`) uses 1299 "Incline machine press" and says so.

- **Food log (owner, 2026-11-06: "a meal and calorie tracker like Yazio"; online is fine):** a Food tab
  with calories, protein, carbs and fat against the Plan's targets. Owner's usual foods (all in the app):
  boiled eggs, beef tagine, barbecue, avocado milkshake with dates, dates and milk, chicken with fries,
  chicken with "légumes" (= vegetables), lentils, chicken and rice, pâtes au thon, rfissa, msemen,
  beghrir, harcha, zitoun, amlou, fromage blanc, lben, couscous.

## What the app does (all three build phases are in)
- **Exercise library, by muscle AND by machine.** Every exercise and every machine shows a picture,
  because the owner doesn't know machine names. Each machine gets a "Find it in the gym" description.
- **Personalised plan** from a setup questionnaire: goal, days per week (the user picks 2–6),
  experience, where they train (gym / dumbbells at home / no equipment), joints to protect (knees,
  lower back, shoulders, wrists), and body data (sex, age, height, weight; used only for calorie/protein
  targets and tracking).
- **Today's workout** with the weight to use for each exercise, and why (+2.5 kg, same, deload).
  "Other workout" picks any workout of the plan for today. A week strip shows workouts done (tick) and
  the ones left (ring); a card on Today says done for today / week done / walk / rest.
- **Adaptive week** (Today and Plan): see "Plan rules". After 3 weeks above or below the plan, Today
  offers to switch the number of days ("Keep my plan" hides it for 3 weeks).
- **Set logger** with a "last time" column, a rest timer (−15 s / +15 s / skip), a voice coach
  (on-device text-to-speech, offline) and beeps for the last 3 seconds. The screen stays on.
- **"Machine taken? Swap"**: alternatives for the same main muscle on other equipment, sets/reps kept;
  or "do it later" (moves the exercise to the end).
- **Your gym** (Settings, and "Leave out" on setup step 3): "Machines in my gym" (untick what the gym
  lacks, `profile.missing`), "No floor exercises" and "No jumping" (`profile.avoid`). They apply to the
  plan, the swaps and the warm-up / cool-down; the library still shows everything (with "On the floor" /
  "Jumps" chips on the exercise page).
- **Handles and bars guide** (`content/attachments.json`, drawings in `components/attachments.tsx`):
  long bar, V-handle, angled pushdown bar, short bar (straight or EZ), rope, single handle, ankle strap.
  What each looks like and is for, how to clip it on, its exercises. Reached from Exercises → By machine,
  the lat pulldown / seated row / cable station pages, and a "Clip on" card on cable exercises (also a
  line in the workout screen).
- **Exercise page**: looping animation (with 0.5× slow motion), the steps, common mistakes, tempo,
  "Listen" (reads the steps aloud) and "Count my reps" (a voice paces each rep).
- **Progress**: body weight (log + chart), strength gains, workouts done vs planned, sets per muscle,
  recent workouts.
- **Food** tab: a day (‹ › to other days) with kcal / protein / carbs / fat eaten vs targets, four meals
  (breakfast, lunch, dinner, snacks), "Same as yesterday" on an empty meal, a 7-day calorie chart. Add:
  search (offline: dishes, Ciqual, the user's foods), recent foods (last amount), a list of the Moroccan
  dishes, "Search packaged foods online" (Open Food Facts), barcode scan (expo-camera → Open Food Facts),
  "Create a food" (per 100 g, optional portion; a barcode not found online can be saved this way). Amount
  screen: portions with a ½-step counter or grams, live macros, meal; tapping a logged food edits/removes it.
- **Backup**: Settings → save a JSON file through the share sheet (Drive, email...) and restore from one
  (includes the food log and the user's foods).
- **Warm-up and cool-down**: guided and timed inside the workout screen (a 10 s "get ready" before each
  move, "switch sides" halfway on two-sided ones, voice + beeps, pause / next / skip). Shown on Today.
  Each workout row records them (`warmup` / `cooldown`: 0 not done, 1 done, 2 skipped).

## Plan rules (v1, deterministic, no AI) — `mobile/src/plan/`
- Days set the split: 2–3 = full body · 4 = upper/lower · 5 = push/pull/legs + upper/lower · 6 = push/pull/legs ×2.
- The week adapts (`schedule.ts`). Next workout = the one done least recently (never done first, then
  rotation order): a picked workout keeps the skipped one first in line. Every finished workout counts
  toward the week, whatever the day. The ones still owed go on the days left (from today, or tomorrow
  once today's is done), choosing the days by score: default days (2: Mon Thu · 3: Mon Wed Fri · 4: Mon
  Tue Thu Fri · 5: Mon–Wed Fri Sat · 6: Mon–Sat) count 1.5, +1 per recent week (last 6) with a workout
  that weekday, Sunday −3, today +0.25; each pair of back-to-back days costs 0.75 (full body: 4). Later
  days avoid the same family (upper, lower, push...) two days running. Other days: "Walk" for fat-loss
  goals, else rest. Suggesting another number of days: the last 3 full weeks with a workout since the
  plan (or its days) changed, all above or all below → their rounded average (2–6).
- The goal sets reps and rest: muscle 3×8–12, 90 s · strength 4–5×4–6, 2–3 min · general 2–3×12–15 ·
  fat loss (and "lose fat + build muscle") = the muscle scheme + a calorie deficit (~500 kcal) + daily steps.
  Small-muscle exercises use 2×12–15 (3×8–12 for strength). Beginners get 5 exercises, then 6, then 7.
- Each workout = 4 main lifts (every time) + extras that take turns in the slots left (new 1, some 2,
  exp 3). Turn n (= times that workout was finished, `planTurns()`) starts the extras at n × slots, so
  each extra comes back every few weeks; when there are no more extras than slots, nothing rotates. The
  Plan screen says which extras come next. Progression is per exercise, so a returning extra keeps its weight.
- Each slot has a ranked list of candidate exercises (`CANDIDATES` in `plan.ts`); the first one the user
  can do (equipment, joints, the gym's machines, floor / jumping) is picked. Machines come first for the
  small muscles, and the B workout uses another machine for the same move where it can (assisted chin-up
  after the pulldown). The same lists seed "Machine taken? Swap".
- Exercise tags (`scripts/build_library.py`): `floor` = lying, sitting or kneeling on the floor (needs a
  mat; kneeling cable crunch included), `jump` = jumps, hops, burpees, skipping, sprints. Name and step
  patterns, with `floor` / `jump` overrides in `curated.json`.
- Progression ("double progression", `progression.ts`): top of the rep range on every set → +2.5 kg next
  time. No more total reps than the best at that weight for 3 workouts in a row → drop 10% and build back up.
- Calorie estimate: Mifflin-St Jeor × activity factor (1.375 / 1.55 / 1.725 by days) − 500 kcal, never
  below 1,500 (men) / 1,200 (women). Protein ≈ 1.6 g per kg. Steps 8,000 when cutting. Uses the latest
  logged weight. For the test profile (`plan.test.ts`): ≈ 2,400 kcal, 150 g, 8,000 steps.
- Warm-up and cool-down (`routine.ts`), from the workout's own exercises (a swap changes them):
  warm-up = easy cardio (gym: incline treadmill walk 3 min, bike if knees; home: jumping jacks 60 s, high
  knees at a wall if knees) + 2 mobility moves for the day's focus (≥70% leg sets = lower, ≤30% = upper,
  else full body). Cool-down = one stretch for each of the 3 muscle groups with the highest score (sets as
  main muscle; big groups also get half the sets where they help), standing stretches first. 30 s per move,
  per side when two-sided. Joint limits swap moves out (no kneeling or deep knee bends for knees, no
  overhead stretch for shoulders, no plank for wrists). Only bodyweight moves or a cardio machine.
  No floor: standing stand-ins (1585 standing hamstring stretch, 1687 step-back hip flexor stretch,
  1365 upper back stretch); glutes and lower back have none, so the next group takes the slot. No
  jumping drops jumping jacks; a missing treadmill falls back to the bike.
- Macro targets: protein 1.6 g/kg, fat 25% of the calories, carbs the rest, each rounded to 5 g. For the
  test profile: 2,400 kcal · 150 g protein · 65 g fat · 305 g carbs.
- Changing a rule means changing its test in `mobile/src/plan/__tests__/` (they pin a reference plan).

## Content: checked 2026-10-05
- **Text/data:** `hasaneyldrm/exercises-dataset` on GitHub. MIT licence. 1,324 exercises with muscles,
  equipment and steps in 10 languages, including French (no Arabic). Names are English only: French
  names are hand-written in `mobile/content/names_fr.tsv` (all 1,324 covered).
- **Its media is © Gym Visual** (gymvisual.com), not covered by MIT. The repo has the rights holder's
  permission to redistribute at 180×180 with the attribution "© Gym visual". The app shows
  "Animation © Gym visual" on the exercise page and the credit in Settings. It must be licensed before any
  public release (~$0.90 per GIF after 10 in the cart; bulk packs on request). Confirm their terms allow use
  inside a published app. Keep the 180×180 size until then.
- Dataset quirks: some "lever" exercises are landmine presses (0603, 0590), not machines; names have
  typos ("revers", "sitted"). `scripts/build_library.py` cleans names, and `content/curated.json` overrides them.
- **Many stretch/mobility steps don't match their animation** (e.g. 1511 "Hamstring stretch" is shown lying
  down, steps say standing; 3224 "Jack jump" is a straddle jump, not a jumping jack; 1271/1405 need a stick or
  a bench). Check the frames before using a move: `curated.json` can override `steps` (en + fr) as well as names.
  More found 2026-11-06: 0710 "Side hip abduction" is lying on the side; 1585 "Runners stretch" is a
  standing hamstring stretch; 1548 "Chair leg extended stretch" is a hamstring stretch on a bench; no
  standing quad stretch exists in the dataset. The dataset calls the V-handle "v-bar" in row names.
  `curated.json` can also set `k` (kind: 1687 is used as a held stretch).
- **Food values:** Ciqual 2020 (ANSES, Licence Ouverte, 3,000+ generic foods, FR + EN names), read by
  `scripts/ciqual.py` from `.cache/ciqual/` (gitignored). ciqual.anses.fr was down (503) on 2026-11-06 and
  the 2025 edition (doi:10.57745/RDMHWY, 3,484 foods) sits behind a bot check: the official 2020 zip was
  taken from the Internet Archive's copy. Swap in 2025 once downloaded in a browser. Missing kcal is
  computed 4/4/9 (+2 per g fibre). Home dishes (`content/dishes.json`) are recipes of Ciqual ingredients
  as cooked, so every value traces back to Ciqual; portions and Moroccan / Darija search names for common
  foods are in `content/portions.json`. `npm run foods` → `src/data/generated/foods.json` (~340 KB).
  Packaged products: Open Food Facts API (ODbL; User-Agent "Elan/0.5", nothing personal sent); results
  are kept in each log row (values per 100 g), so the log works offline afterwards.
- **Avoid:** `JahelCuadrado/ExerciseGymGifsDB` and `omercotkd/exercises-gifs`. Both say they own no rights.
  Pixabay is fine for decoration only.
- **Fallback with commercial rights:** RepDB free tier. 609 exercises, original static art (start and
  end pose), attribution required, animations only in the paid tier.

## Tech
Expo SDK 57 (React Native 0.86, React Compiler on) + TypeScript, Expo Router. Android first. All data
stays on the phone (expo-sqlite) and the app works offline. Read `mobile/AGENTS.md` before touching Expo
APIs: they change every SDK, so check the installed type definitions, not memory.

```
mobile/
  app.json                 name, package, icons, plugins (fonts are embedded natively here)
  content/                 hand-written content: curated.json (names, mistakes, tempo for ~100 common
                           exercises), machines.json (30 machines + free weights), attachments.json
                           (cable handles and bars), names_fr.tsv
  scripts/build_library.py builds src/data/generated/ + assets/ex/ from ../.cache/exercises-dataset
  scripts/build_foods.py   builds src/data/generated/foods.json from Ciqual + content/dishes.json
  scripts/make_icons.py    draws the icon and splash
  src/app/                 screens (Expo Router): (tabs)/index=Today, plan, exercises, progress;
                           setup, exercise/[id], machine/[id], muscle/[key], workout, swap, settings,
                           gym (machines in my gym), attachments + attachment/[id] (handles and bars),
                           (tabs)/food + food/add, amount, scan, new (the food log)
  src/food/foods.ts        food list, search, macros, Open Food Facts; src/db/food.ts the log tables
  src/data/library.ts      typed access to the generated library, labels, search, sorting
  src/db/                  SQLite schema + migrations (db.ts), workouts, progress queries, backup
  src/plan/                plan.ts, progression.ts, swap.ts, routine.ts (warm-up/cool-down),
                           schedule.ts (the adaptive week) (+ __tests__)
  src/components/week.tsx  the week strip (dots on Today, columns on Plan)
  src/components/routine.tsx  the guided warm-up/cool-down stage and the Today card
  src/lib/coach.ts         beeps, voice, the rest timer, the warm-up/cool-down timer and the rep counter
                           (live outside screens)
  src/i18n/strings.ts      every English and French string
```

- The exercise media (`mobile/assets/ex/`, ~27 MB, Gym Visual's) is **gitignored**: run
  `npm run library` (Python 3 + Pillow + ffmpeg) after a fresh clone. GIFs become 180×180 H.264 MP4s
  (10× smaller, and they can play at 0.5×).
- Commands (in `mobile/`): `npm test` (jest), `npm run typecheck`, `npx expo lint` (refuses Node 20.18:
  `npx eslint src` runs the same rules).
- Emulator: build + install once with `npx expo run:android --no-bundler`, then start Metro detached
  (`npx expo start --port 8081`), `adb reverse tcp:8081 tcp:8081`, launch the app. First bundle ≈ 30 s.
  The emulator is shared with other projects (EtheleaOS runs its Metro on :8081): if :8081 is taken, use
  :8082 and set the debug app's `debug_http_host` to `localhost:8082` (its shared_prefs, via `run-as`).
- Standalone APK (no Metro): `cd mobile/android && gradlew.bat assembleRelease
  -PreactNativeArchitectures=arm64-v8a` → `android/app/build/outputs/apk/release/app-release.apk`, copied to
  the repo root as `Elan-<version>-phone.apk` (~73 MB); with `arm64-v8a,x86_64` it also runs on the
  emulator (`Elan-<version>.apk`, ~100 MB). Signed with the debug key: fine for sideloading, not for the
  Play Store. Both are gitignored and too big to send: the owner copies them by USB or Google Drive.
- Version: `version` + `android.versionCode` in `app.json` **and** `versionName` / `versionCode` in
  `android/app/build.gradle` (prebuild isn't re-run). Now 0.5.0 / 6; Settings shows it. Native changes
  go in `android/` by hand too (0.5.0 added the CAMERA permission to AndroidManifest.xml for expo-camera).
- Verify every screen on the emulator before calling it done (see the global CLAUDE.md: AVD
  `Pixel7_API36`, `droid.py`). The welcome and setup screens are the stack root: pressing BACK there
  leaves the app.

## Design
- `design/mockup/`: the approved screen mockup (canvas files, 9 screens). A live copy is private
  to the owner (link in Claude's memory, not in the repo).
- Dark ground `#0F1113`, surfaces `#181B1F` / `#21252A`, text `#F2F3F1`, muted `#9BA3AB`.
- Accent: lime `#C8F03C`, with text on the accent `#12150A`.
- Fonts: Barlow Condensed (headings, numbers) + Barlow (body). Touch targets ≥ 44 px.
- Owner feedback 2026-10-05: "beautiful"; asked for machine pictures everywhere (done).
- Owner feedback 2026-10-06 (after testing): "this app is gorgeous"; asked for a warm-up and a cool-down,
  offered as a choice, up to 3 moves each (done, 0.2.0).
- Icon: a dark "É" on lime (`scripts/make_icons.py`).

## Next (not built)
Better animations for the most-used exercises, camera "what machine is this?", iOS, a workout history
detail page, step counting, rest-timer notification when the phone is locked.

## Open questions for the owner
- Gym Visual licence: which exercises, or the price of the full pack (needed before going public).
- Keep the name Élan?
