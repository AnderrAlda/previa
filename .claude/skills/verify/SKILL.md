---
name: verify
description: Drive the previa mobile app against a fresh local Supabase with the seed, through Maestro on a device (Expo Go on the iOS simulator, Android emulator when one runs) or through Playwright on the web build where no simulator exists. Signs in the seeded user with a real email code read from local mailpit, taps, types, screenshots and reads the screen. Use to prove any app behaviour live before calling a change done.
---

# Verify previa on a device

Everything goes through one script. Run it from anywhere in the repo:

```bash
S=$(git rev-parse --show-toplevel)/.claude/skills/verify/scripts/verify.sh
$S up        # cold start: this worktree's Supabase from zero + seed, apps/mobile/.env, Metro, simulators
$S up web    # same stack, but the web export served on the app port instead of Metro and simulators
$S doctor    # read-only: is this instance worth driving?
$S flow      # tabs on whatever `up` started: e2e/tabs.yaml on ios, or e2e/web/tabs.mjs on web
$S flow apps/mobile/e2e/<flow>.yaml android
$S down      # stop the app server and Supabase; screenshots stay
eval "$($S env)"   # point your own supabase commands at this worktree's stack
```

Before you write new flows, read [features/README.md](features/README.md) for the map of what to drive and how.

## Launch

`up` reaches a usable app from nothing, and every step is idempotent:

1. `supabase stop --no-backup`, then `supabase start -x studio,edge-runtime,logflare,vector,imgproxy,realtime`. The CLI is `pnpm dlx supabase@3.5.0` (the system binary is broken here). A fresh volume applies every migration and `supabase/seed.sql`. Mailpit stays on, because the sign-in code is read from it.
2. If something holds the API port after the stop (macOS `trustd` sometimes holds 54321), the API moves 10 ports up, recorded in `.verify/api-port`. To force a port, set `VERIFY_API_PORT=<port>`.
3. Writes `apps/mobile/.env` (gitignored) with the `API_URL` and `ANON_KEY` from `supabase status -o env`.
4. Boots an iPhone simulator if none is booted. Fixes the status bar at 9:41 with a full battery, so screenshots from two runs compare byte for byte. Fails if Expo Go is missing.
5. If `adb` sees a device, runs `adb reverse` for the app port and the API port, so `127.0.0.1` works on the emulator too.
6. Starts Metro with `expo start --clear` on the app port in its own process group, logs to `.verify/server.log`, and records the group in `.verify/server.pgid`. Ready means `GET /status` answers `packager-status:running`.

`up web` replaces steps 4 to 6: it runs `expo export -p web --clear` into `apps/mobile/dist` (after `.env` is written, because the export inlines it), then serves it with `expo serve` on the app port. Ready means `GET /` answers 200. `.verify/target` records `native` or `web`, and `doctor`, `flow` and `down` follow it.

The first bundle takes about 20 s after a `--clear`. Flows wait up to 180 s for the sign-in screen.

## Doctor

`$S doctor` first prints this worktree's slot, project id, database container and app port. It exits 0 only when all of these hold: auth answers at the URL in `.env`; the seed is loaded (4 cities and the `prueba` profile of `prueba@previa.test`); mailpit answers; `.env` matches the running stack's URL and key; Metro answers and belongs to this skill; Expo Go is on the booted simulator; Maestro runs. It also prints the Android device, or `none`. Run it first whenever anything looks off.

## Drive

The driver is Maestro 2.13 (`~/.maestro/maestro/bin/maestro`). It needs Java 17, and the script sets `JAVA_HOME=/opt/homebrew/opt/openjdk@17` when unset. Flows live in `apps/mobile/e2e/`:

- `enter-code.yaml` is a subflow. It clears Expo Go, opens `${APP_URL}`, dismisses Expo Go's developer-menu intro, enters `EMAIL`, and taps `mándame el código`. It reads the code from mailpit with `scripts/otp.js`, enters it, and taps `entrar`.
- `sign-in.yaml` runs `enter-code.yaml` for `prueba@previa.test`, who has a profile, and waits for `id: tab-index`. Start every flow with `- runFlow: sign-in.yaml`.
- `sign-up.yaml` signs up a fresh email through onboarding, with a taken username and a filtered name on the way, then signs out and back in.
- `tabs.yaml` signs in, then for each tab taps `id: tab-<route>`, asserts the screen's copy, and screenshots it.
- `check-in.yaml` signs in, opens the camera, takes the double photo, and screenshots the viewfinder and the review.

The script passes `APP_ID` (`host.exp.Exponent` on iOS, `host.exp.exponent` on Android), `APP_URL` (`exp://127.0.0.1:<app port>`), `MAIL_URL` (this stack's mailpit) and `OUT` (the run folder) as env. Use `appId: ${APP_ID}` and `takeScreenshot: ${OUT}/<name>`.

Stable handles: tabs are `id: tab-index|tab-buscar|tab-listas|tab-tu`, and check-in is `text: "check-in"` (accessibility label). Elsewhere use visible Spanish copy. Maestro `text:` is a full-string regex, so wrap fragments in `.*`.

To read the screen at any point, dump the accessibility tree:

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ~/.maestro/maestro/bin/maestro --device <udid> hierarchy
xcrun simctl io booted screenshot /path/shot.png   # raw pixels without a flow
```

### Camera

The simulator has no lens, and no stub ships in the app. See [features/check-in.md](features/check-in.md) for what each platform shows and how flows fake a photo.

## Web (Linux servers without a simulator)

The factory server is Linux with no simulator and 3.7 GB of RAM shared with another agent. There the only driver is the web build:

```bash
export NODE_OPTIONS=--max-old-space-size=1536
flock /home/ander/fabrica/pesado.lock bash -c "$S up web && $S doctor && $S flow; $S down"
```

Run the whole cycle inside the lock and end it with `down`, so nothing heavy outlives the lock. The first `up` pulls about 4 GB of Supabase images, so check `df -h /` first: on 2026-12-06 that pull filled the disk.

Flows are Node scripts in `apps/mobile/e2e/web/` that use Playwright 1.65.2 (a devDependency of `apps/mobile`, Chromium 1255). `sign-in.mjs` exports `enterCode(page, url, email)` and `signIn(page, url)`, the twins of `enter-code.yaml` and `sign-in.yaml`. `tabs.mjs` and `sign-up.mjs` are the twins of `tabs.yaml` and `sign-up.yaml`. `flow` passes `APP_URL`, `MAIL_URL` and `OUT`, and runs the script from `apps/mobile`. React Native Web turns `testID` into `data-testid`, so `page.getByTestId('tab-buscar')` finds the same handles Maestro uses. The viewport is 390×844 at 2×. On failure, a script writes `failure.png`.

The web build is a stand-in for the device. It proves routing, data, copy and layout, and it does not prove native modules, gestures or safe areas. Say so in the PR when a change depends on them.

## Demo data

`verify.sh demo` loads the demo city (`scripts/demo`, see the README) into the running stack: run it after `up`, then sign in with `signIn(page, APP_URL, 'demo@previa.test')`. Loading again resets the demo accounts to the same rows. `e2e/web/demo.mjs` screenshots every tab, a search, a venue and a profile with it; it is not in `v1.sh`, whose flows expect only the seed.

## Evidence

Each `flow` writes `.verify/runs/<timestamp>-<platform>/`: the flow's own screenshots, plus, on a device, `maestro/` with Maestro's step log and a screenshot on failure. `.verify/` is gitignored. Proof standards:

- Go through the real user path. Sign in by typing the emailed code, never by injecting a session.
- Capture the action and the result. Assert the copy that proves the state before each screenshot.
- Check side effects in Postgres for anything that writes: `docker exec supabase_db_<project> psql -U postgres -c '<query>'`, with the project id that `doctor` prints.
- Two cold runs (`down`, `up`, `flow`) of `tabs.yaml`, or of `tabs.mjs` after `up web`, give byte-identical PNGs (both measured). A diff in a screenshot means the UI changed.

## Cleanup

`$S down` kills only the process group in `.verify/server.pgid`, stops this worktree's Supabase stack with `--no-backup`, and clears the status bar override. `.verify/runs/` survives.

## Isolation

Each worktree has its own stack, so agents in separate worktrees verify at the same time without resetting each other's database. `verify.sh` picks a slot from the worktree path:

| | main checkout | linked worktree |
|---|---|---|
| slot | 0 | 1 to 99, from `cksum` of the path |
| project id | `previa` | `previa-<slot>` |
| ports | 54320 to 54329, as in `config.jsonc` | `54320 + 100 × slot` and the next 9 |
| app port (Metro or web) | 8081 | `8081 + slot` |

The script exports `SUPABASE_PROJECT_ID` and the `SUPABASE_*_PORT` overrides, so `config.jsonc` and CI stay on `previa` and 54321. `up`, `doctor` and `down` touch only their own slot's containers, volumes and server. Two worktrees can hash to the same slot. Then `up` fails on a held port, and `VERIFY_SLOT=<n>` picks another one.

A `supabase` command you type yourself reaches slot 0 by default. Run `eval "$($S env)"` first to point it at this worktree's stack.

`up` still resets the database of its own slot, so two sessions in the same worktree share one stack. `up` refuses to start when the app port is held by a server this skill did not start. On a Mac there is still one booted simulator, shared by all worktrees.

## Android

The path is wired (`adb reverse`, `APP_ID`, `flow … android`), but it has never run on this Mac, which has no Android SDK. On first use, install Expo Go on the emulator, then prove `tabs.yaml` and fix this section.
