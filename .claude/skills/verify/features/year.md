# Year

`tu año de noche` at `/year/<yyyy>`: four short screens (saliste N noches por N sitios, el que más repetiste, lo que más sonó, tu ruta más larga) and `compartir como imagen`, which snapshots the card (`react-native-view-shot`) into the share sheet (`expo-sharing`) on native and downloads `previa-<year>-<slide>.png` on web (`html2canvas-pro`). Pure rules in `packages/core/src/stats.ts` (`yearStats`, `nightYears`): the year is read off `night_of`, so the night of 31 Dec into 1 Jan counts in the year that ended. Nothing is stored.

## Sub-features

- Card testID `year-<id>` (`nights`, `top-venue`, `top-genre`, `longest-route`); its body has `aria-label` `<label>: <value>. <detail>`.
- `anterior` / `siguiente` step through; the route screen links `ver esa noche`.
- Year without nights: `en <year> no saliste…`.

## How to get to it (user POV)

Sign in, open `tú`, tap `tu año de noche · <year>` under `tus números` (latest year with nights). Seed: `vecina` → 20 noches (fewer in January–February, the seed is relative to today), Vermut y Vinilo, sin notas, Vermut y Vinilo → Sótano Nueve.

## Driving it with Maestro

No Maestro flow yet (native share sheet). On web: `verify.sh flow apps/mobile/e2e/web/year.mjs` (read-only; checks the downloaded PNG).

## Gotchas

- `react-native-view-shot` exposes its TS source under the `react-native` condition; `apps/mobile/tsconfig.json` maps it to `lib/index.d.ts`.
