# Follow

A signed-in user opens another user's profile from a link (`previa://u/<handle>`, or `/u/<handle>` on web), follows or unfollows them, and sees that user's venues and lists. What they see is decided by the database: following unlocks the `followers` venues and lists, and `chosen` ones never show.

## Sub-features

- The profile shows the display name, `@username`, the city, `N seguidores · N siguiendo`, a `sitios` section and a `listas` section. Non-public rows carry a muted `solo seguidores` or `secreto`. What you cannot see yet shows as a padlock count, see [Secret](./secret.md).
- `follow-button` reads `seguir` and, once followed, `dejar de seguir`. The follower count moves at once and is confirmed by the server.
- On your own profile there is no button, only `eres tú`.
- An unknown or invalid handle shows `no hay nadie con ese nombre.`. A failed load shows `reintentar`.
- `tu` has a `compartir tu perfil` button that opens the share sheet with the profile link.

## How to get to it (user POV)

- Open the link `previa://u/noctambula` (Expo Go: `${APP_URL}/--/u/noctambula`), signed in.
- On web, go to `/u/noctambula`.
- Share your own link from `tú` with `compartir tu perfil`.

## Driving it with Maestro

Preconditions:

- Signed in through `- runFlow: sign-in.yaml`.
- Seed state: `prueba` does not follow `noctambula`.

- **Follow and unfollow.** Run `verify.sh flow apps/mobile/e2e/follow.yaml`. It opens the link, asserts the public venue, taps `follow-button`, asserts the followers venue, unfollows, and writes `1-publico.png`, `2-siguiendo.png` and `3-sin-seguir.png`.
- **On web.** Run `verify.sh flow apps/mobile/e2e/web/follow.mjs`. It writes `1-publico`, `2-siguiendo`, `3-sin-seguir` and `4-no-existe`, and ends with `prueba` not following `noctambula`.
- **Read the row back.** `docker exec supabase_db_<project> psql -U postgres -c 'select * from public.follows'`.

## Gotchas

- The flow follows and then unfollows, so it leaves the seed as it found it and can run twice. If it fails halfway, `prueba` may still follow `noctambula`; reset the stack with `verify.sh down` and `up`.
- `follow-button` wraps the button, so assert the label (`seguir`, `dejar de seguir`) with text, not the id.
- `seguir` also matches inside `dejar de seguir` and `seguidores`. Match the full text.
- On web, `expo serve` of the single-page export answers only `/`, so `page.goto('/u/noctambula')` is a 404. `follow.mjs` pushes the path into the running app with `history.pushState` and a `popstate` event.
- `Trastero Sin Nombre` is `chosen` and must never show to `prueba`.
