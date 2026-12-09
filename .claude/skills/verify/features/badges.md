# Badges

`tú` shows `insignias · N/7`: the badges you have earned, then the locked ones with how to get them. They are pure rules in `packages/core/src/badges.ts` (`BADGES`, `nightStats`, `badgeBoard`) over your own diary, read on each night's city clock. Nothing is stored and nobody else sees them.

## Sub-features

- Earned badge: solid frame, `award` icon, title; `aria-label` `insignia ganada: <title>`.
- Locked badge: dashed frame, padlock, title and hint; `aria-label` `insignia bloqueada: <title>. <hint>`.
- testIDs: `badges` (section) and `badge-<id>` (row).

## How to get to it (user POV)

Sign in and open `tú`; the section sits above `tus noches`. Seed: `vecina@previa.test` has 20 Madrid nights at Vermut y Vinilo (23:30 local), the ten most recent closed at Sótano Nueve (04:00 local): 4/7 (primera noche, cerraste 10 discotecas, lo de siempre, lunes). `prueba` has 0/7.

## Driving it with Maestro

No Maestro flow yet. On web: `verify.sh flow apps/mobile/e2e/web/badges.mjs` (read-only: checks vecina's 4/7 by `aria-label` and prueba's 0/7).

## Gotchas

- Seed check-ins have no photos in storage; the diary does not sign photos, so they count here (they do not show on venue pages or the feed).
- A check-in from a flow (locals, heat) can change vecina's counts: run badges.mjs first or on a fresh stack.
