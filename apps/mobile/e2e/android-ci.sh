#!/usr/bin/env bash
# CI (job e2e-android): inside a running Android emulator, installs Expo Go, starts the local
# Supabase and Metro, and runs the six v1 Maestro flows.
set -euo pipefail
E2E=$(cd "$(dirname "$0")" && pwd)
VERIFY=$E2E/../../../.claude/skills/verify/scripts/verify.sh
# Left running, Metro, Maestro or the emulator keep the runner's step open until the job times
# out: stop all of them here, keeping the flows' exit code (set +e: under errexit a pkill that
# matches nothing would end the trap with status 1).
trap 'rc=$?; set +e; "$VERIFY" down; pkill -9 -f maestro; pkill -9 -f qemu-system; adb kill-server; exit $rc' EXIT
# #98: the app follows the phone's language and the emulator boots in en-US; the flows read Spanish.
adb root >/dev/null && adb wait-for-device
adb shell setprop persist.sys.locale es-ES
adb shell setprop ctl.restart zygote
sleep 5
until adb shell pm path android >/dev/null 2>&1; do sleep 2; done
until [ "$(adb shell getprop init.svc.bootanim | tr -d '\r')" = stopped ]; do sleep 2; done
sleep 10
curl -fsSL -o /tmp/expo-go.apk "$("$E2E/scripts/expo-go-url.sh" androidClientUrl)"
adb install -r /tmp/expo-go.apk
"$VERIFY" up native
"$E2E/native.sh" android
