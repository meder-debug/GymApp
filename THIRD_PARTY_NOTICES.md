# Third-party content

The MIT licence in `LICENSE` covers the code and the hand-written content of this repository
(`mobile/content/`, the plan rules, the drawings of handles and bars, the icon, the beeps).
It does **not** cover the third-party material below, which keeps its own licence.

## Not included: exercise pictures and animations (© Gym Visual)

The exercise pictures and animations are © [Gym Visual](https://gymvisual.com/). They are **not in this
repository** and are **not** licensed under MIT. `npm run library` downloads them from the
[exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset) repository into `mobile/assets/ex/`
(gitignored), where the rights holder allows redistribution at 180×180 with the credit "© Gym visual".
The app shows that credit. Anyone who publishes an app built from this code (for example on the Play
Store) must get their own licence from Gym Visual, or replace the media.

## Included, with attribution

| What | Where | Source | Licence |
|---|---|---|---|
| Exercise names, muscles, equipment, steps (10 languages) | `mobile/src/data/generated/library.json` | [exercises-dataset](https://github.com/hasaneyldrm/exercises-dataset), © 2026 Hasan Emir Yıldırım | MIT |
| Food composition values | `mobile/src/data/generated/foods.json` | [Ciqual 2020](https://ciqual.anses.fr/), ANSES | [Licence Ouverte / Etalab 2.0](https://www.etalab.gouv.fr/licence-ouverte-open-licence/) |
| Barlow and Barlow Condensed fonts | `mobile/android/app/src/main/assets/fonts/`, npm `@expo-google-fonts/*` | Jeremy Tribby | [SIL Open Font License 1.1](https://openfontlicense.org/) |

## Used online, not stored in the repository

Packaged food values come from the [Open Food Facts](https://world.openfoodfacts.org/) API at run time,
under the [Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).

npm packages keep their own licences (see `mobile/package-lock.json`).
