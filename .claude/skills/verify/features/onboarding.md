# Onboarding

A user who verifies an email code and has no profile row lands on `una cosa más` instead of the tabs. They pick a username, a name and a home city, tap `listo`, and land on `noche`. The next sign-in with the same email skips this screen.

## Sub-features

- `onboarding-create` writes the `profiles` row and shows the tabs.
- `onboarding-invalid` rejects a malformed username, a blank name or no city before any write, with one dry line in the accent colour.
- `onboarding-taken` rejects a username someone already has with `ese usuario ya lo tiene alguien. prueba otro.`
- `onboarding-blocked` rejects a username or name the content filter (`PV001`) blocks with `ese nombre no pasa el filtro. sin etiquetas ni insultos.` (or `ese usuario …`).
- `onboarding-leave` signs out with `no soy yo, salir`.

## How to get to it (user POV)

- Sign in with an email that has never signed in before.

## Driving it with Maestro

Preconditions:

- `verify.sh doctor` exits 0.

- **Whole path.** `verify.sh flow apps/mobile/e2e/sign-up.yaml` makes a fresh email and username with `scripts/new-user.js`, signs up through `enter-code.yaml`, tries the seeded username `prueba` and the name `reina de los kanis`, then finishes, signs out and signs back in straight to `noche`.
- **Web.** After `up web`, `$S flow apps/mobile/e2e/web/sign-up.mjs` runs the same path in Playwright and screenshots `1-onboarding` to `5-back-in`. It fills `getByTestId('username')` and `getByTestId('display-name')` and clicks the city by its lowercase name.
- **Fields.** Inputs are `id: username` and `id: display-name`. Cities are their lowercase names (`bilbao`). Run `hideKeyboard` before tapping a city or `listo`.
- **Read back.** `docker exec supabase_db_previa psql -U postgres -c "select username, display_name, c.name from profiles p join cities c on c.id = p.home_city_id"`.

## Gotchas

- `enter-code.yaml` is a subflow: pass `EMAIL` in `runFlow.env` and assert where it lands yourself.
- The seeded user `prueba@previa.test` has a profile (`prueba`, Madrid), so `sign-in.yaml` never sees this screen.
