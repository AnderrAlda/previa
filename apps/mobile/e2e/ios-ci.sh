#!/usr/bin/env bash
# CI (job e2e-ios, macOS): boots an iPhone simulator with Expo Go and runs the v1 Maestro flows
# against the hosted Supabase test project (VERIFY_REMOTE_* from the secrets, docs/ci-ios.md).
# rate.yaml is left out: the simulator has no camera to take its photo (Android runs it).
set -euo pipefail
E2E=$(cd "$(dirname "$0")" && pwd)
VERIFY=$E2E/../../../.claude/skills/verify/scripts/verify.sh
export JAVA_HOME=${JAVA_HOME_17_arm64:-${JAVA_HOME_17_X64:-$JAVA_HOME}}
# Maestro comes from its own workflow step, before the secrets are in the environment.
export PATH=$HOME/.maestro/bin:$PATH

udid=$(xcrun simctl list devices available -j | node -e '
  const d = Object.values(JSON.parse(require("fs").readFileSync(0)).devices).flat();
  process.stdout.write(d.find((x) => x.name.startsWith("iPhone"))?.udid ?? "")')
[[ -n $udid ]] || { echo "no iPhone simulator" >&2; exit 1; }
xcrun simctl boot "$udid"
mkdir -p /tmp/ExpoGo.app
curl -fsSL "$("$E2E/scripts/expo-go-url.sh" iosClientUrl)" | tar -xz -C /tmp/ExpoGo.app
xcrun simctl install "$udid" /tmp/ExpoGo.app

"$VERIFY" up native
"$E2E/native.sh" ios sign-up check-in lists follow secret
