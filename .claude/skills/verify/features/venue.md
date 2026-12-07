# Venue

A signed-in user opens a venue page at `venue/<id>` (web: `/venue/<id>`). It shows the name, the kind, a lock and the audience note when the venue is not public, the average score and number of ratings, the vibe summary from `venue_vibe`, the photos of the check-ins the viewer may see, and the written reviews. A venue the viewer cannot see (secret without access, or a bad id) shows a lock and `este sitio es secreto o no existe.`. The database decides all of it through RLS; the app adds no permission logic.

## Sub-features

- Header: name, kind (`bar`, `coctelería`, ...), and for non-public venues a Feather `lock` with `solo seguidores` or `secreto`.
- Score line `9 · 1 nota` (comma decimal, `notas` in plural) and the vibe lines: up to three genres, ambience, crowd age, dress code, door, `se llena a las 1h, se vacía a las 5h`, `copa 8,50 € · caña 3 €`, `entrada gratis` when the median entry is 0. With no ratings it reads `aún sin notas`.
- `fotos`: each check-in photo with the front big and the back as a small inset, newest first, with `@username`. Empty: `aún sin fotos`.
- `reseñas`: ratings with a written review, as `n/10 · @username`. Empty: `aún sin reseñas`.
- Locked state: lock icon and `este sitio es secreto o no existe.`. A failed load shows `reintentar`.
- Entry points: tapping a venue row in `u/<handle>`, or the name in a list item of `lists/<id>`.
- Saving a rating refreshes the page (the `venue` query is invalidated).

## How to get to it (user POV)

- Open a profile (`/u/noctambula`) and tap a venue under `sitios`.
- Open a list and tap a venue name.
- On web, go to `/venue/<id>`. Seed ids: Terraza Luciérnaga `b0000000-0000-0000-0000-0000000000a1` (public), Rincón del Murciélago `...a2` (followers), Trastero Sin Nombre `...a3` (chosen).

## Driving it with Maestro

Preconditions:

- Signed in through `- runFlow: sign-in.yaml` (web: `signIn`).
- Seed state: `prueba` does not follow `noctambula`; no ratings yet.

- **On web.** Run `verify.sh flow apps/mobile/e2e/web/venue.mjs`. It opens Rincón before following (locked copy, `1-secreto-sin-acceso`), follows `noctambula` and taps Rincón from the profile (`2-seguidor`: lock, `solo seguidores`, `aún sin notas`), checks in at Terraza with the fake camera, rates it, and opens Terraza (`3-terraza`: score, vibe lines, signed photos loaded with `naturalWidth > 0`, the review). It unfollows at the end.
- **Maestro.** No yaml twin yet; open `${APP_URL}/--/venue/<id>` and assert the same copy.

## Gotchas

- Expect `9 · 1 nota` only on a fresh stack. Each run adds a check-in and a rating at Terraza, so a second run on the same stack shows `2 notas`. Reset with `verify.sh down` and `up`.
- As on `follow.mjs`, `expo serve` only answers `/`, so the flow pushes paths with `history.pushState` and a `popstate` event.
- A secret venue and a nonexistent id look the same on purpose.
- Photos are signed URLs valid for one hour; the signing call only returns URLs for photos the storage policy lets the viewer read.
- Tied genres keep the enum order, so one rating with techno, house and indie reads `techno, house, indie`, not alphabetical.
- On web the profile stays in the DOM under the venue page, so `solo seguidores` can match a profile row too. Wait for `aún sin notas` first and take `.last()`.
- The back photo inset is black on web: Chromium's fake camera gives a black frame for the back lens.
