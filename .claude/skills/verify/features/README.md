# previa verification map

This directory is the maintained source for verifying what a previa user can do in the mobile app. Read this index before you drive the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Run `verify.sh up` for a fresh stack: migrations, `supabase/seed.sql`, mailpit, Metro on this worktree's app port, and the iOS simulator with Expo Go. Where no simulator exists, run `verify.sh up web` instead: the same stack, with the web export on the app port.
- `verify.sh doctor` exits 0.
- The seed has 4 cities (Madrid, Barcelona, Valencia, Bilbao), 20 invented venues, and auth user `prueba@previa.test` (id `f0000000-0000-0000-0000-00000000000f`) with profile `prueba` in Madrid. A second user `noche@previa.test` (id `f0000000-0000-0000-0000-0000000000b0`, profile `noctambula`, Madrid) owns three venues with fixed ids (`Terraza Luciérnaga` public `b0000000-0000-0000-0000-0000000000a1`, `Rincón del Murciélago` followers `...a2`, `Trastero Sin Nombre` chosen `...a3`) and two lists (`Para empezar la noche` public, `Después de las tres` followers). `prueba` does not follow `noctambula`. A third user `rumbera@previa.test` (profile `rumbera`, followed by nobody) has two old public nights whose rated check-ins give five public venues a vibe (see [Search](./search.md)); her check-ins have no photos in storage. A fourth user `vecina@previa.test` (profile `vecina`, Madrid, followed by nobody) has exactly 20 past Madrid nights, the local badge threshold (see [Locals](./locals.md)).
- Never drive a stack that another session started or is using.

## Driving conventions

- Start every flow with `- runFlow: sign-in.yaml`. It clears Expo Go, grants the camera at launch, and signs in through the code screen.
- Use `appId: ${APP_ID}`. Name screenshots without a folder, as in `takeScreenshot: 1-noche`.
- Prefer `id:` handles (`tab-index`, `tab-buscar`, `tab-listas`, `tab-tu`), then accessibility labels (`check-in`, `disparar`), then visible Spanish copy as a full-match regex.
- Run flows with `verify.sh flow apps/mobile/e2e/<flow>.yaml [ios|android]`.
- On web, write the flow as `apps/mobile/e2e/web/<flow>.mjs`, sign in with `signIn` from `sign-in.mjs`, and run it with `verify.sh flow apps/mobile/e2e/web/<flow>.mjs`. Find handles with `page.getByTestId('<id>')` and copy with `page.getByText`.

## Proof and skip reporting

- Assert the copy that proves a state before you screenshot it.
- For anything that writes, also read the row back: `docker exec supabase_db_<project> psql -U postgres -c '<query>'`, with the project id that `verify.sh doctor` prints.
- Report the run folder `.verify/runs/<timestamp>-<platform>/` with every proof.
- Android has never run on this Mac (no SDK). Report it as not run. Never claim it from an iOS run.

## Feature entry contract

Each feature file starts with an H1 title and one paragraph describing the user-visible behaviour. It then has exactly four H2 sections in this order: `Sub-features`, `How to get to it (user POV)`, `Driving it with Maestro`, and `Gotchas`.

## Features

- [Sign-in](./sign-in.md) covers the email code, the wrong-code error, and sign-out.
- [Onboarding](./onboarding.md) covers the welcome cards and a new user's first run: city, username and name, suggested people, notifications, and the taken and filtered errors.
- [Tabs](./tabs.md) covers the four tabs: noche, buscar, listas, tú.
- [Check-in](./check-in.md) covers the camera, the double photo, and review.
- [Follow](./follow.md) covers another user's profile at `u/<handle>`, follow and unfollow, and the venues that follow unlocks.
- [Secret](./secret.md) covers the padlocks on a profile, the unlock on follow, and `tu gente` (the chosen audience) in `ajustes`.
- [Lists](./lists.md) covers `listas`, the list form, adding venues with a note, reordering, and who sees a list.
- [Search](./search.md) covers `buscar`: the vibe filters and the hits in the home city.
- [Venue](./venue.md) covers the venue page at `venue/<id>`: score, vibe, photos, reviews, and the lock for secret venues.
- [Rating](./rating.md) covers the post-check-in form (`puntuar`), the missing-fields message, the review filter, and `nota guardada`.
- [Feed](./feed.md) covers the check-ins of the people you follow on `noche`, paging, and the 5 s refresh check with two users.
- [Diary](./diary.md) covers `tus noches` in `tú` and the night page `night/<id>`: route, reel with hours, company and review.
- [Presence](./presence.md) covers `noche` with friends by neighbourhood, ghost mode in `ajustes`, and the 6-hour expiry.
- [Social](./social.md) covers reactions and comments under a night at `night/<id>`: who reacted (never a count), the comment filter, removing comments.
- [Share](./share.md) covers `compartir` on a night (author only), a list and a profile: the story card, its PNG and the deep link; a list that is not public shares only the padlock and the hook.
- [Routes](./routes.md) covers `guardar ruta` on another user's night and `rutas guardadas` in `listas`, with stops at hidden venues left out.
- [Locals](./locals.md) covers the local badge next to a review and on profiles.
- [Badges](./badges.md) covers `insignias` in `tú`: earned and locked badges worked out from your diary.
- [Stats](./stats.md) covers `tus números` in `tú`: nights, venues, repeated venue, genre and arrival from your diary.
- [Year](./year.md) covers `tu año de noche`: the yearly summary in short screens and its image export.
- [Delete account](./delete-account.md) covers `borrar cuenta` in `ajustes`: confirmation, photos and rows gone, sign-out, and signing up again.
- [Catalog](./catalog.md) covers the design-system catalogue at `/catalog` (development only): every `src/ui` primitive, the sheet and the toast.
