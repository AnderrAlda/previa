#!/usr/bin/env bash
# CI (job e2e-android): inside a running Android emulator, installs Expo Go, starts the local
# Supabase and Metro, and runs the six v1 Maestro flows.
set -euo pipefail
E2E=$(cd "$(dirname "$0")" && pwd)
VERIFY=$E2E/../../../.claude/skills/verify/scripts/verify.sh
# The emulator hangs on the runner's graceful shutdown until the job times out: kill it here.
trap 'pkill -9 -f qemu-system || true' EXIT
curl -fsSL -o /tmp/expo-go.apk "$("$E2E/scripts/expo-go-url.sh" androidClientUrl)"
adb install -r /tmp/expo-go.apk
"$VERIFY" up native
"$E2E/native.sh" android
