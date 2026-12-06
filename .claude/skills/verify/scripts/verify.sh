#!/usr/bin/env bash
# Drives the previa mobile app for verification.
#   verify.sh up                  cold start: fresh Supabase + seed, apps/mobile/.env, Metro, simulators
#   verify.sh doctor              read-only health check of everything `up` started
#   verify.sh flow [file] [ios|android]   run a Maestro flow (default apps/mobile/e2e/tabs.yaml on ios)
#   verify.sh down                stop Metro and Supabase; keeps .verify/runs
set -euo pipefail

ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
STATE=$ROOT/.verify
MOBILE=$ROOT/apps/mobile
MAIL=http://127.0.0.1:54324
METRO_PORT=8081
# mailpit stays on: the sign-in code is read from it.
EXCLUDE=studio,edge-runtime,logflare,vector,imgproxy,realtime
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}
MAESTRO=${MAESTRO:-$(command -v maestro || echo "$HOME/.maestro/maestro/bin/maestro")}

# The API URL comes from the running stack: `up` may move it off 54321.
api_url() { supabase status -o env 2>/dev/null | sed -n 's/^API_URL="\(.*\)"$/\1/p'; }
stack_key() { supabase status -o env 2>/dev/null | sed -n 's/^ANON_KEY="\(.*\)"$/\1/p'; }
env_url() { sed -n 's/^EXPO_PUBLIC_SUPABASE_URL=//p' "$MOBILE/.env" 2>/dev/null; }
env_key() { sed -n 's/^EXPO_PUBLIC_SUPABASE_ANON_KEY=//p' "$MOBILE/.env" 2>/dev/null; }
# .verify/api-port records an API port moved off 54321 by `up`; every CLI call needs it.
supabase() {
  (cd "$ROOT" && { [[ ! -f $STATE/api-port ]] || export SUPABASE_API_PORT=$(<"$STATE/api-port"); } &&
    pnpm dlx supabase@3.5.0 "$@")
}
log() { printf '[verify] %s\n' "$*" >&2; }
die() { log "FAIL: $*"; exit 1; }

ios_udid() { xcrun simctl list devices booted -j | node -e '
  const d = Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat();
  process.stdout.write(d[0]?.udid ?? "")'; }
android_serial() { command -v adb >/dev/null && adb devices | awk 'NR>1 && $2=="device" {print $1; exit}'; }

# metro.pgid holds the process group of the Metro this skill started.
stop_metro() {
  [[ -f $STATE/metro.pgid ]] || return 0
  kill -- "-$(<"$STATE/metro.pgid")" 2>/dev/null || true
  rm -f "$STATE/metro.pgid"
}

up() {
  mkdir -p "$STATE"
  stop_metro
  lsof -nP -iTCP:$METRO_PORT -sTCP:LISTEN >/dev/null && die "port $METRO_PORT is held by a process this skill did not start"

  log "supabase: cold start (volumes dropped, migrations + seed applied)"
  supabase stop --no-backup >/dev/null 2>&1 || true
  # On some Macs trustd holds 54321. The CLI reads SUPABASE_<SECTION>_<KEY> over
  # config.jsonc, so the move stays local and CI keeps 54321.
  rm -f "$STATE/api-port"
  if [[ -n ${VERIFY_API_PORT:-} ]] || lsof -nP -iTCP:54321 -sTCP:LISTEN >/dev/null; then
    echo "${VERIFY_API_PORT:-54331}" >"$STATE/api-port"
    log "supabase: 54321 is taken, API on $(<"$STATE/api-port")"
  fi
  supabase start -x "$EXCLUDE" >"$STATE/supabase.log" 2>&1 || { tail -20 "$STATE/supabase.log"; die "supabase start"; }

  local anon api
  api=$(api_url)
  anon=$(stack_key)
  [[ -n $anon ]] || die "no ANON_KEY in 'supabase status -o env'"
  printf 'EXPO_PUBLIC_SUPABASE_URL=%s\nEXPO_PUBLIC_SUPABASE_ANON_KEY=%s\n' "$api" "$anon" >"$MOBILE/.env"
  log "wrote apps/mobile/.env"

  local udid; udid=$(ios_udid)
  if [[ -z $udid ]]; then
    udid=$(xcrun simctl list devices available -j | node -e '
      const d = Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat();
      process.stdout.write(d.find((x) => x.name.startsWith("iPhone"))?.udid ?? "")')
    [[ -n $udid ]] || die "no iPhone simulator available"
    xcrun simctl boot "$udid"
  fi
  # Fixed status bar so screenshots from two runs compare byte for byte.
  xcrun simctl status_bar "$udid" override --time 9:41 --batteryState charged --batteryLevel 100 \
    --cellularBars 4 --wifiBars 3 --dataNetwork wifi
  xcrun simctl listapps "$udid" | grep -q host.exp.Exponent || die "Expo Go is not installed on simulator $udid"
  log "ios: simulator $udid"

  local serial; serial=$(android_serial || true)
  if [[ -n $serial ]]; then
    adb -s "$serial" reverse tcp:$METRO_PORT tcp:$METRO_PORT >/dev/null
    adb -s "$serial" reverse "tcp:${api##*:}" "tcp:${api##*:}" >/dev/null
    log "android: $serial (Metro and Supabase reversed onto the device's 127.0.0.1)"
  else
    log "android: no device; flows run on ios only"
  fi

  log "metro: starting on :$METRO_PORT (log: .verify/metro.log)"
  (cd "$MOBILE" && set -m && nohup pnpm exec expo start --clear --port $METRO_PORT \
    </dev/null >"$STATE/metro.log" 2>&1 &)
  for _ in $(seq 1 60); do
    curl -s -m 2 "http://127.0.0.1:$METRO_PORT/status" | grep -q packager-status:running && break
    sleep 2
  done
  curl -s -m 2 "http://127.0.0.1:$METRO_PORT/status" | grep -q packager-status:running || die "metro not ready"
  ps -o pgid= -p "$(lsof -tiTCP:$METRO_PORT -sTCP:LISTEN)" | tr -d ' ' >"$STATE/metro.pgid"
  log "ready. next: verify.sh doctor, then verify.sh flow"
}

# RLS hides seed rows from anon, so this asks Postgres directly.
seed_loaded() {
  docker exec supabase_db_previa psql -U postgres -tAc \
    "select (select count(*) from public.cities) = 4 and exists (select 1 from auth.users where email = 'prueba@previa.test')" |
    grep -qx t
}
our_metro() {
  [[ -f $STATE/metro.pgid ]] && kill -0 -- "-$(<"$STATE/metro.pgid")" 2>/dev/null &&
    curl -sf -m 3 "http://127.0.0.1:$METRO_PORT/status" | grep -q packager-status:running
}

doctor() {
  local bad=0 udid serial
  check() { if "${@:2}" >/dev/null 2>&1; then log "ok    $1"; else log "FAIL  $1"; bad=1; fi; }
  udid=$(ios_udid)
  check "apps/mobile/.env points at a live supabase auth" curl -sf -m 3 "$(env_url)/auth/v1/health"
  check "seed loaded (4 cities, user prueba@previa.test)" seed_loaded
  check "mailpit answers on :54324" curl -sf -m 3 "$MAIL/api/v1/info"
  check "apps/mobile/.env matches the running stack" test -n "$(env_key)" -a "$(env_key)" = "$(stack_key)" -a "$(env_url)" = "$(api_url)"
  check "metro started by this skill answers on :$METRO_PORT" our_metro
  check "ios simulator booted with Expo Go" bash -c "xcrun simctl listapps '$udid' | grep -q host.exp.Exponent"
  check "maestro runs (JAVA_HOME=$JAVA_HOME)" "$MAESTRO" --version
  serial=$(android_serial || true)
  log "info  android device: ${serial:-none}"
  return $bad
}

flow() {
  local file=${1:-$MOBILE/e2e/tabs.yaml} platform=${2:-ios} device app
  case $platform in
    ios) device=$(ios_udid); app=host.exp.Exponent ;;
    android) device=$(android_serial || true); app=host.exp.exponent ;;
    *) die "platform must be ios or android" ;;
  esac
  [[ -n $device ]] || die "no $platform device running"
  local out; out=$STATE/runs/$(date +%Y%m%d-%H%M%S)-$platform
  mkdir -p "$out"
  log "flow $(basename "$file") on $platform -> $out"
  # takeScreenshot names land under $out/<date>/<flow>/takeScreenshot/; copied up to $out.
  "$MAESTRO" --device "$device" test "$file" -e APP_ID="$app" \
    --test-output-dir "$out" --debug-output "$out/maestro"
  find "$out" -path '*/takeScreenshot/*.png' -exec cp {} "$out/" \;
  ls "$out"/*.png
}

down() {
  stop_metro
  supabase stop --no-backup >/dev/null 2>&1 || true
  rm -f "$STATE/api-port"
  local udid; udid=$(ios_udid)
  [[ -n $udid ]] && xcrun simctl status_bar "$udid" clear
  log "stopped. evidence kept in .verify/runs"
}

case ${1:-} in
  up) up ;;
  doctor) doctor ;;
  flow) shift; flow "$@" ;;
  down) down ;;
  *) sed -n '2,6p' "$0"; exit 2 ;;
esac
