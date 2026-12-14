#!/usr/bin/env bash
# Drives the previa mobile app for verification.
#   verify.sh up [native|web]     cold start: fresh Supabase + seed, apps/mobile/.env, then
#                                 native: Metro + simulators; web: static web export served on the app port
#   verify.sh doctor              read-only health check of everything `up` started
#   verify.sh flow [file] [ios|android|web]   Maestro flow on a device, or Playwright script on web
#                                 (default: e2e/tabs.yaml on ios after `up`, e2e/web/tabs.mjs after `up web`)
#   verify.sh demo                load the demo city (scripts/demo) into the running stack; sign in as demo@previa.test
#   verify.sh down                stop the app server and Supabase; keeps .verify/runs
#   verify.sh env                 print this worktree's SUPABASE_* exports, for eval in your shell
# up native boots what the machine has (iOS simulator with xcrun, a running Android emulator).
# VERIFY_REMOTE_URL/_ANON_KEY/_SERVICE_KEY: use a hosted test project instead (docs/ci-ios.md).
set -euo pipefail

ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
STATE=$ROOT/.verify
MOBILE=$ROOT/apps/mobile
# Each worktree runs its own stack, so agents in parallel never reset each other's database.
# The slot comes from the worktree path and picks the project id and a block of 100 ports.
# The main checkout is slot 0: project previa on the config.jsonc ports, the same as CI.
if [[ -n ${VERIFY_SLOT:-} ]]; then
  SLOT=$VERIFY_SLOT
elif [[ $(git -C "$ROOT" rev-parse --absolute-git-dir) == $(git -C "$ROOT" rev-parse --path-format=absolute --git-common-dir) ]]; then
  SLOT=0
else
  SLOT=$(($(printf %s "$ROOT" | cksum | cut -d' ' -f1) % 99 + 1))
fi
PORTS=$((54320 + 100 * SLOT))
PROJECT=previa; ((SLOT == 0)) || PROJECT=previa-$SLOT
# The CLI reads SUPABASE_<SECTION>_<KEY> over config.jsonc.
export SUPABASE_PROJECT_ID=$PROJECT SUPABASE_DB_SHADOW_PORT=$PORTS SUPABASE_API_PORT=$((PORTS + 1)) \
  SUPABASE_DB_PORT=$((PORTS + 2)) SUPABASE_STUDIO_PORT=$((PORTS + 3)) SUPABASE_LOCAL_SMTP_PORT=$((PORTS + 4)) \
  SUPABASE_ANALYTICS_PORT=$((PORTS + 7)) SUPABASE_DB_POOLER_PORT=$((PORTS + 9))
MAIL=http://127.0.0.1:$SUPABASE_LOCAL_SMTP_PORT
APP_PORT=$((8081 + SLOT))
# mailpit stays on: the sign-in code is read from it.
EXCLUDE=studio,edge-runtime,logflare,vector,imgproxy,realtime
export JAVA_HOME=${JAVA_HOME:-/opt/homebrew/opt/openjdk@17}
MAESTRO=${MAESTRO:-$(command -v maestro || echo "$HOME/.maestro/maestro/bin/maestro")}

# The API URL comes from the running stack: `up` may move it off the slot's port.
api_url() { supabase status -o env 2>/dev/null | sed -n 's/^API_URL="\(.*\)"$/\1/p'; }
stack_key() { supabase status -o env 2>/dev/null | sed -n 's/^ANON_KEY="\(.*\)"$/\1/p'; }
env_url() { sed -n 's/^EXPO_PUBLIC_SUPABASE_URL=//p' "$MOBILE/.env" 2>/dev/null; }
env_key() { sed -n 's/^EXPO_PUBLIC_SUPABASE_ANON_KEY=//p' "$MOBILE/.env" 2>/dev/null; }
# .verify/api-port records an API port moved by `up`; every CLI call needs it.
supabase() {
  (cd "$ROOT" && { [[ ! -f $STATE/api-port ]] || export SUPABASE_API_PORT=$(<"$STATE/api-port"); } &&
    pnpm dlx supabase@3.5.0 "$@")
}
log() { printf '[verify] %s\n' "$*" >&2; }
die() { log "FAIL: $*"; exit 1; }
# .verify/target is what the last `up` started: native or web.
target() { cat "$STATE/target" 2>/dev/null || echo none; }

ios_udid() { command -v xcrun >/dev/null || return 0; xcrun simctl list devices booted -j | node -e '
  const d = Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat();
  process.stdout.write(d[0]?.udid ?? "")'; }
android_serial() { command -v adb >/dev/null && adb devices | awk 'NR>1 && $2=="device" {print $1; exit}'; }

# server.pgid holds the process group of the Metro or web server this skill started.
stop_server() {
  [[ -f $STATE/server.pgid ]] || return 0
  kill -- "-$(<"$STATE/server.pgid")" 2>/dev/null || true
  rm -f "$STATE/server.pgid"
}
server_ready() {
  if [[ $(target) == web ]]; then
    curl -sf -m 2 -o /dev/null "http://127.0.0.1:$APP_PORT/"
  else
    curl -s -m 2 "http://127.0.0.1:$APP_PORT/status" | grep -q packager-status:running
  fi
}

# Boots what this machine has: the iOS simulator on a Mac, an already running Android
# emulator or device anywhere (CI starts one on Linux). Needs at least one.
boot_devices() {
  local api=$1 udid= serial=
  if command -v xcrun >/dev/null; then
    udid=$(ios_udid)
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
  else
    log "ios: no xcrun on this machine"
  fi

  serial=$(android_serial || true)
  if [[ -n $serial ]]; then
    adb -s "$serial" shell pm list packages host.exp.exponent | grep -q . || die "Expo Go is not installed on $serial"
    adb -s "$serial" reverse tcp:$APP_PORT tcp:$APP_PORT >/dev/null
    # A hosted Supabase (VERIFY_REMOTE_URL) is reached over the network, not reversed.
    [[ $api != http://127.0.0.1:* ]] || adb -s "$serial" reverse "tcp:${api##*:}" "tcp:${api##*:}" >/dev/null
    log "android: $serial (Metro and Supabase reversed onto the device's 127.0.0.1)"
  else
    log "android: no device"
  fi
  [[ -n $udid || -n $serial ]] || die "no ios simulator nor android device"
}

up() {
  local target=${1:-native}
  [[ $target == native || $target == web ]] || die "up takes native or web"
  mkdir -p "$STATE"
  stop_server
  lsof -nP -iTCP:$APP_PORT -sTCP:LISTEN >/dev/null && die "port $APP_PORT is held by a process this skill did not start"

  local anon api
  if [[ -n ${VERIFY_REMOTE_URL:-} ]]; then
    # A hosted test project (iOS in CI): its database is reset by the caller, not here.
    api=$VERIFY_REMOTE_URL
    anon=${VERIFY_REMOTE_ANON_KEY:?VERIFY_REMOTE_ANON_KEY is needed with VERIFY_REMOTE_URL}
    log "supabase: hosted test project $api"
  else
    log "supabase: cold start of project $PROJECT, ports $PORTS-$((PORTS + 9)) (volumes dropped, migrations + seed applied)"
    supabase stop --no-backup >/dev/null 2>&1 || true
    # On some Macs trustd holds 54321, so a held API port moves 10 up.
    rm -f "$STATE/api-port"
    if [[ -n ${VERIFY_API_PORT:-} ]] || lsof -nP -iTCP:"$SUPABASE_API_PORT" -sTCP:LISTEN >/dev/null; then
      echo "${VERIFY_API_PORT:-$((SUPABASE_API_PORT + 10))}" >"$STATE/api-port"
      log "supabase: $SUPABASE_API_PORT is taken, API on $(<"$STATE/api-port")"
    fi
    supabase start -x "$EXCLUDE" >"$STATE/supabase.log" 2>&1 ||
      { tail -n 20 "$STATE/supabase.log"; die "supabase start (if another worktree holds slot $SLOT's ports, set VERIFY_SLOT)"; }
    api=$(api_url)
    anon=$(stack_key)
  fi
  [[ -n $anon ]] || die "no ANON_KEY in 'supabase status -o env'"
  printf 'EXPO_PUBLIC_SUPABASE_URL=%s\nEXPO_PUBLIC_SUPABASE_ANON_KEY=%s\n' "$api" "$anon" >"$MOBILE/.env"
  log "wrote apps/mobile/.env"
  echo "$target" >"$STATE/target"

  local serve
  if [[ $target == web ]]; then
    # The export inlines .env, so it runs after .env is written.
    log "web: exporting to apps/mobile/dist (log: .verify/export.log)"
    (cd "$MOBILE" && pnpm exec expo export -p web --clear >"$STATE/export.log" 2>&1) ||
      { tail -n 20 "$STATE/export.log"; die "expo export -p web"; }
    serve="pnpm exec expo serve --port $APP_PORT"
  else
    boot_devices "$api"
    serve="pnpm exec expo start --clear --port $APP_PORT"
  fi

  log "app server: starting on :$APP_PORT (log: .verify/server.log)"
  (cd "$MOBILE" && set -m && nohup $serve </dev/null >"$STATE/server.log" 2>&1 &)
  for _ in $(seq 1 60); do server_ready && break; sleep 2; done
  server_ready || die "app server not ready"
  ps -o pgid= -p "$(lsof -tiTCP:$APP_PORT -sTCP:LISTEN)" | tr -d ' ' >"$STATE/server.pgid"
  log "ready. next: verify.sh doctor, then verify.sh flow"
}

# RLS hides seed rows from anon, so this asks Postgres directly.
seed_loaded() {
  docker exec "supabase_db_$PROJECT" psql -U postgres -tAc \
    "select (select count(*) from public.cities) = 4 and exists (select 1 from public.profiles where username = 'prueba')" |
    grep -qx t
}
our_server() {
  [[ -f $STATE/server.pgid ]] && kill -0 -- "-$(<"$STATE/server.pgid")" 2>/dev/null && server_ready
}

doctor() {
  local bad=0 udid serial
  check() { if "${@:2}" >/dev/null 2>&1; then log "ok    $1"; else log "FAIL  $1"; bad=1; fi; }
  log "info  target: $(target), slot $SLOT, project $PROJECT (db container supabase_db_$PROJECT), app :$APP_PORT"
  check "apps/mobile/.env points at a live supabase auth" curl -sf -m 3 "$(env_url)/auth/v1/health"
  check "seed loaded (4 cities, profile prueba)" seed_loaded
  check "mailpit answers on :$SUPABASE_LOCAL_SMTP_PORT" curl -sf -m 3 "$MAIL/api/v1/info"
  check "apps/mobile/.env matches the running stack" test -n "$(env_key)" -a "$(env_key)" = "$(stack_key)" -a "$(env_url)" = "$(api_url)"
  check "app server started by this skill answers on :$APP_PORT" our_server
  if [[ $(target) == web ]]; then
    check "playwright launches chromium" bash -c "cd '$MOBILE' && node -e \"require('playwright').chromium.launch().then((b) => b.close())\""
  else
    udid=$(ios_udid)
    check "ios simulator booted with Expo Go" bash -c "xcrun simctl listapps '$udid' | grep -q host.exp.Exponent"
    check "maestro runs (JAVA_HOME=$JAVA_HOME)" "$MAESTRO" --version
    serial=$(android_serial || true)
    log "info  android device: ${serial:-none}"
  fi
  return $bad
}

flow() {
  local platform=${2:-} file=${1:-} device app out
  [[ -n $platform ]] || { [[ $(target) == web ]] && platform=web || platform=ios; }
  out=$STATE/runs/$(date +%Y%m%d-%H%M%S)-$platform
  if [[ $platform == web ]]; then
    file=$(realpath "${file:-$MOBILE/e2e/web/tabs.mjs}")
    mkdir -p "$out"
    log "flow $(basename "$file") on web -> $out"
    (cd "$MOBILE" && APP_URL=http://127.0.0.1:$APP_PORT MAIL_URL=$MAIL OUT=$out node "$file")
    ls "$out"/*.png
    return
  fi
  case $platform in
    ios) device=$(ios_udid); app=host.exp.Exponent ;;
    android) device=$(android_serial || true); app=host.exp.exponent ;;
    *) die "platform must be ios, android or web" ;;
  esac
  [[ -n $device ]] || die "no $platform device running"
  mkdir -p "$out"
  log "flow $(basename "${file:=$MOBILE/e2e/tabs.yaml}") on $platform -> $out"
  # takeScreenshot names land under $out/<date>/<flow>/takeScreenshot/; copied up to $out.
  local rc=0
  "$MAESTRO" --device "$device" test "$file" -e APP_ID="$app" -e APP_URL="exp://127.0.0.1:$APP_PORT" -e MAIL_URL="$MAIL" \
    -e OTP_URL="${VERIFY_REMOTE_URL:-}" -e OTP_KEY="${VERIFY_REMOTE_SERVICE_KEY:-}" \
    --test-output-dir "$out" --debug-output "$out/maestro" || rc=$?
  # Maestro writes every -e value in plain text to its debug output (commands.json): no file
  # holding the service key may stay in the evidence, which CI uploads as an artifact.
  if [[ -n ${VERIFY_REMOTE_SERVICE_KEY:-} ]]; then
    { grep -rlF --null -- "$VERIFY_REMOTE_SERVICE_KEY" "$out" || true; } | xargs -0r rm -f --
  fi
  find "$out" -path '*/takeScreenshot/*.png' -exec cp {} "$out/" \;
  ls "$out"/*.png
  return $rc
}

down() {
  stop_server
  supabase stop --no-backup >/dev/null 2>&1 || true
  rm -f "$STATE/api-port" "$STATE/target"
  local udid; udid=$(ios_udid)
  [[ -z $udid ]] || xcrun simctl status_bar "$udid" clear
  log "stopped. evidence kept in .verify/runs"
}

case ${1:-} in
  up) shift; up "$@" ;;
  doctor) doctor ;;
  flow) shift; flow "$@" ;;
  demo)
    eval "$(supabase status -o env | sed -n 's/^\(API_URL\|SERVICE_ROLE_KEY\)=/export \1=/p')"
    [[ -n ${API_URL:-} ]] || die "no running stack: run up first"
    (cd "$ROOT" && SUPABASE_URL=$API_URL SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY pnpm --silent demo:load) ;;
  down) down ;;
  env)
    [[ ! -f $STATE/api-port ]] || SUPABASE_API_PORT=$(<"$STATE/api-port")
    for v in ${!SUPABASE_*}; do printf 'export %s=%s\n' "$v" "${!v}"; done ;;
  *) sed -n '2,13p' "$0"; exit 2 ;;
esac
