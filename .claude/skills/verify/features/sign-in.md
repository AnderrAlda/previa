# Sign-in

A signed-out user enters an email, gets a six-digit code by email, types it in, and lands on the `noche` tab. There are no passwords. A signed-in user can sign out from `tú`.

## Sub-features

- `signin-code` sends a code to the email and moves to the code step.
- `signin-verify` accepts the emailed code and shows the tabs.
- `signin-bad-email` rejects a malformed email with `ese email no parece un email.`
- `signin-bad-code` rejects a wrong code with `ese código no vale o ya ha caducado.`
- `signin-other-email` goes back to the email step with `otro email`.
- `signout` from `tú` returns to the email step.

## How to get to it (user POV)

- Open the app while signed out. The sign-in screen is the only route.
- On `tú`, tap `cerrar sesión`.

## Driving it with Maestro

Preconditions:

- `verify.sh doctor` exits 0.

- **Send code.** Tap `ya tengo cuenta` (skips the welcome cards), tap `tu@email.com`, type `prueba@previa.test`, and tap `mándame el código`. The screen reads `te ha llegado un código a prueba@previa.test.`
- **Read code.** Run `- runScript: { file: scripts/otp.js, env: { EMAIL: prueba@previa.test } }`. Then `${output.otp}` holds the newest code from this stack's mailpit (`MAIL_URL`, passed by `verify.sh`).
- **Verify.** Tap `código`, type `${output.otp}`, and tap `entrar`. `id: tab-index` becomes visible.
- **Whole path.** `- runFlow: sign-in.yaml` does all three steps.
- **On web.** `await signIn(page, process.env.APP_URL)` from `apps/mobile/e2e/web/sign-in.mjs` does the whole path in Playwright, reading the code from mailpit.
- **Sign out.** Tap `id: tab-tu`, then tap `cerrar sesión`. `ya tengo cuenta` is visible again.

## Gotchas

- The seeded user gets the `magic_link` email (measured). A brand-new email may get `confirmation` instead (not tested). Both use `supabase/templates/code.html`, which carries `{{ .Token }}`. Without it the mail has only a link and sign-in cannot finish.
- `clearState` also wipes Expo Go, so its developer-menu intro and the menu itself open over the app and hide it from Maestro. `sign-in.yaml` dismisses both.
- `auth.rate_limit.email_sent` is 2 per hour, but local mailpit does not enforce it. Three sign-ins on one stack within an hour all got their codes (measured).
- The seeded user has a profile, so it lands on the tabs. A new email lands on onboarding; see [onboarding.md](./onboarding.md).
