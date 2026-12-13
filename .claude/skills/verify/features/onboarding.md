# Onboarding

Signed out, the app opens on three welcome cards (`siguiente`, `empezar`, or `ya tengo cuenta` to skip) before the email. A user who verifies an email code and has no profile row then walks four steps instead of the tabs: `¿de dónde sales?` (city, `sigue`), `una cosa más` (username and name with an initials preview, `listo` writes the profile), `gente de <ciudad>` (the `suggested_follows` RPC: people whose home is that city, locals first with a `local` badge, then the most followed; `seguir` / `siguiendo`, then `sigue` or `ahora no`) and `¿te avisamos?` (`avísame` asks for notifications with the reason on screen, `ahora no` skips; the root layout then never asks in that session). The last step lands on `noche`. The next sign-in with the same email skips all of it.

## Sub-features

- `onboarding-create` writes the `profiles` row and shows the tabs.
- `onboarding-invalid` rejects a malformed username, a blank name or no city before any write, with one dry line in the accent colour.
- `onboarding-taken` rejects a username someone already has with `ese usuario ya lo tiene alguien. prueba otro.`
- `onboarding-blocked` rejects a username or name the content filter (`PV001`) blocks with `ese nombre no pasa el filtro. sin etiquetas ni insultos.` (or `ese usuario …`).
- `onboarding-leave` signs out with `no soy yo, salir` (city step).
- `onboarding-people` follows suggested people of the chosen city; with demo data the feed is full on arrival.
- `onboarding-push` explains notifications before the system prompt.

## How to get to it (user POV)

- Sign in with an email that has never signed in before.

## Driving it with Maestro

Preconditions:

- `verify.sh doctor` exits 0.

- **Whole path.** `verify.sh flow apps/mobile/e2e/sign-up.yaml` makes a fresh email and username with `scripts/new-user.js`, signs up through `enter-code.yaml`, tries the seeded username `prueba` and the name `reina de los kanis`, then finishes, signs out and signs back in straight to `noche`.
- **Web.** After `up web`, `$S flow apps/mobile/e2e/web/sign-up.mjs` runs the same path in Playwright and screenshots `1-onboarding` to `5-back-in`. Other flows that need a fresh user call `onboard(page, { username, name })` from `web/sign-in.mjs` (Madrid, no follows, no notifications).
- **From zero with a full feed.** After `up web` and `$S demo`, `$S flow apps/mobile/e2e/web/onboarding.mjs web` screenshots the welcome cards (`0a`–`0c`), every step (`1-city` … `4-push`) and `5-feed` with the followed people's nights.
- **Fields.** Inputs are `id: username` and `id: display-name`. Cities are their lowercase names (`bilbao`). Run `hideKeyboard` before tapping a city or `listo`.
- **Read back.** `docker exec supabase_db_previa psql -U postgres -c "select username, display_name, c.name from profiles p join cities c on c.id = p.home_city_id"`.

## Gotchas

- `enter-code.yaml` is a subflow: pass `EMAIL` in `runFlow.env` and assert where it lands yourself.
- The seeded user `prueba@previa.test` has a profile (`prueba`, Madrid), so `sign-in.yaml` never sees this screen.
