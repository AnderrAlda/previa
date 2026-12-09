# Stats

`tú` shows `tus números` above the badges: nights, distinct venues, the venue you repeat most (2+ nights), the genre most often in your notes and your mean arrival time (first check-in of each night, on the city clock, averaged across midnight). Pure rules in `packages/core/src/stats.ts` (`profileStats`) over your own diary; the diary select brings each stop's note genres (`rating:ratings(music)`). Nothing is stored. Hidden while the diary is empty.

## Sub-features

- Rows with testID `stat-<id>` (`nights`, `venues`, `top-venue`, `top-genre`, `arrival`) and `aria-label` `<label>: <value>`; section testID `stats`.
- No repeated venue: `ninguno todavía`. No notes: `sin notas todavía`.

## How to get to it (user POV)

Sign in and open `tú`. Seed: `vecina` → 20 noches, 2 sitios, Vermut y Vinilo · 20 noches, sin notas, 23:30. `rumbera` → 2 noches, 5 sitios, ninguno repetido, indie (her arrival depends on `now()`, not asserted).

## Driving it with Maestro

No Maestro flow yet. On web: `verify.sh flow apps/mobile/e2e/web/stats.mjs` (read-only).

## Gotchas

- Flows that add check-ins for vecina (locals, heat) change her numbers: run stats.mjs first or on a fresh stack.
