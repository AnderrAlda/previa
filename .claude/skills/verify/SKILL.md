---
name: verify
description: Drive the previa mobile app (Expo Go on the iOS simulator, Android emulator when one runs) against a fresh local Supabase with the seed, through Maestro. Signs in the seeded user with a real email code read from local mailpit, taps, types, screenshots and reads the screen. Use to prove any app behaviour live before calling a change done.
---

# Verify previa on a device

Everything goes through one script. Run it from anywhere in the repo:

```bash
S=$(git rev-parse --show-toplevel)/.claude/skills/verify/scripts/verify.sh
$S up        # cold start: Supabase from zero + seed, apps/mobile/.env, Metro, simulators
$S doctor    # read-only: is this instance worth driving?
$S flow      # apps/mobile/e2e/tabs.yaml on ios: sign in, screenshot the four tabs
$S flow apps/mobile/e2e/<flow>.yaml android
$S down      # stop Metro and Supabase; screenshots stay
```

Before you write new flows, read [features/README.md](features/README.md) for the map of what to drive and how.

## Launch

`up` reaches a usable app from nothing, and every step is idempotent:

1. `supabase stop --no-backup`, then `supabase start -x studio,edge-runtime,logflare,vector,imgproxy,realtime`. The CLI is `pnpm dlx supabase@3.5.0` (the system binary is broken here). A fresh volume applies every migration and `supabase/seed.sql`. Mailpit stays on, because the sign-in code is read from it.
2. If something holds port 54321 after the stop (macOS `trustd` sometimes does), the API moves to 54331 through `SUPABASE_API_PORT`, recorded in `.verify/api-port`. `config.jsonc` and CI keep 54321. To force a port, set `VERIFY_API_PORT=<port>`. A bare `supabase status` you type yourself reports 54321 unless you export `SUPABASE_API_PORT=$(cat .verify/api-port)` first.
3. Writes `apps/mobile/.env` (gitignored) with the `API_URL` and `ANON_KEY` from `supabase status -o env`.
4. Boots an iPhone simulator if none is booted. Fixes the status bar at 9:41 with a full battery, so screenshots from two runs compare byte for byte. Fails if Expo Go is missing.
5. If `adb` sees a device, runs `adb reverse` for 8081 and the API port, so `127.0.0.1` works on the emulator too.
6. Starts Metro with `expo start --clear --port 8081` in its own process group, logs to `.verify/metro.log`, and records the group in `.verify/metro.pgid`. Ready means `GET :8081/status` answers `packager-status:running`.

The first bundle takes about 20 s after a `--clear`. Flows wait up to 180 s for the sign-in screen.

## Doctor

`$S doctor` exits 0 only when all of these hold: auth answers at the URL in `.env`; the seed is loaded (4 cities and `prueba@previa.test`); mailpit answers on 54324; `.env` matches the running stack's URL and key; Metro answers and belongs to this skill; Expo Go is on the booted simulator; Maestro runs. It also prints the Android device, or `none`. Run it first whenever anything looks off.

## Drive

The driver is Maestro 2.13 (`~/.maestro/maestro/bin/maestro`). It needs Java 17, and the script sets `JAVA_HOME=/opt/homebrew/opt/openjdk@17` when unset. Flows live in `apps/mobile/e2e/`:

- `sign-in.yaml` clears Expo Go, opens `exp://127.0.0.1:8081`, dismisses Expo Go's developer-menu intro, enters `prueba@previa.test`, and taps `mándame el código`. It reads the code from mailpit with `scripts/otp.js`, enters it, and waits for `id: tab-index`. Start every flow with `- runFlow: sign-in.yaml`.
- `tabs.yaml` signs in, then for each tab taps `id: tab-<route>`, asserts the screen's copy, and screenshots it.
- `check-in.yaml` signs in, opens the camera, takes the double photo, and screenshots the viewfinder and the review.

The script passes `APP_ID` (`host.exp.Exponent` on iOS, `host.exp.exponent` on Android) and `OUT` (the run folder) as env. Use `appId: ${APP_ID}` and `takeScreenshot: ${OUT}/<name>`.

Stable handles: tabs are `id: tab-index|tab-buscar|tab-listas|tab-tu`, and check-in is `text: "check-in"` (accessibility label). Elsewhere use visible Spanish copy. Maestro `text:` is a full-string regex, so wrap fragments in `.*`.

To read the screen at any point, dump the accessibility tree:

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@17 ~/.maestro/maestro/bin/maestro --device <udid> hierarchy
xcrun simctl io booted screenshot /path/shot.png   # raw pixels without a flow
```

### Camera

The simulator has no lens, and no stub ships in the app. See [features/check-in.md](features/check-in.md) for what each platform shows and how flows fake a photo.

## Evidence

Each `flow` writes `.verify/runs/<timestamp>-<platform>/`: the flow's own `takeScreenshot` PNGs, plus `maestro/` with Maestro's step log and a screenshot on failure. `.verify/` is gitignored. Proof standards:

- Go through the real user path. Sign in by typing the emailed code, never by injecting a session.
- Capture the action and the result. Assert the copy that proves the state before each screenshot.
- Check side effects in Postgres for anything that writes: `docker exec supabase_db_previa psql -U postgres -c '<query>'`.
- Two cold runs (`down`, `up`, `flow`) of `tabs.yaml` give byte-identical PNGs. A diff in a screenshot means the UI changed.

## Cleanup

`$S down` kills only the process group in `.verify/metro.pgid`, stops the `previa` Supabase stack with `--no-backup`, and clears the status bar override. `.verify/runs/` survives.

## Isolation

There is one stack per machine: project id `previa`, fixed ports, port 8081 for Metro, and one booted simulator. `up` resets the database for everyone, so before running it, check that no other session is using the stack (`docker ps | grep _previa`, `ps aux | grep 'supabase '`). `up` refuses to start when 8081 is held by a Metro this skill did not start.

## Android

The path is wired (`adb reverse`, `APP_ID`, `flow … android`), but it has never run on this Mac, which has no Android SDK. On first use, install Expo Go on the emulator, then prove `tabs.yaml` and fix this section.
