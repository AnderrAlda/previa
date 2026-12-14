#!/usr/bin/env bash
# The v1 Maestro flows on a device: sign up, check in, rate, make a list, follow someone, find a
# secret venue. Needs `verify.sh up native` with Expo Go on the device. Each flow starts from a
# fresh seed (db reset). Usage: native.sh ios|android [flow ...]   (default: all six)
# With VERIFY_REMOTE_DB_URL (the hosted test project, iOS in CI) the reset runs there and also
# loads supabase/ci/hosted.sql; see docs/ci-ios.md.
set -euo pipefail
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
VERIFY=$ROOT/.claude/skills/verify/scripts/verify.sh
platform=${1:?usage: native.sh ios|android [flow ...]}
shift
flows=("$@")
((${#flows[@]})) || flows=(sign-up check-in rate lists follow secret)
eval "$("$VERIFY" env)"
cd "$ROOT"
reset() {
  if [[ -n ${VERIFY_REMOTE_DB_URL:-} ]]; then
    pnpm dlx supabase@3.5.0 --yes db reset --remote="$VERIFY_REMOTE_DB_URL" --sql-paths ci/hosted.sql --sql-paths seed.sql
  else
    pnpm dlx supabase@3.5.0 db reset
  fi
}
# Every flow runs even when one fails, so one CI run shows all failures.
failed=()
for f in "${flows[@]}"; do
  echo "::group::$f"
  reset >"$ROOT/.verify/reset.log" 2>&1 || { tail -n 20 "$ROOT/.verify/reset.log"; exit 1; }
  "$VERIFY" flow "$ROOT/apps/mobile/e2e/$f.yaml" "$platform" || failed+=("$f")
  echo "::endgroup::"
done
((${#failed[@]} == 0)) || { echo "::error::failed on $platform: ${failed[*]}"; exit 1; }
