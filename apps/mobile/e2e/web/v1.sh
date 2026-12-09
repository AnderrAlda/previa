#!/usr/bin/env bash
# The six v1 flows on web: sign up, check in, rate, make a list, follow someone, find a secret venue.
# Needs a stack from `verify.sh up web`. Each flow starts from a fresh seed (db reset): some assert
# the seed's state (parada 1, no followers). Usage: v1.sh [flow ...]   (default: all six)
set -euo pipefail
ROOT=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
VERIFY=$ROOT/.claude/skills/verify/scripts/verify.sh
env_out=$("$VERIFY" env)
eval "$env_out"
flows=("$@")
((${#flows[@]})) || flows=(sign-up check-in rate lists follow secret)
cd "$ROOT"
for f in "${flows[@]}"; do
  echo "::group::$f"
  pnpm dlx supabase@3.5.0 db reset >"$ROOT/.verify/reset.log" 2>&1 || { tail -20 "$ROOT/.verify/reset.log"; exit 1; }
  "$VERIFY" flow "$ROOT/apps/mobile/e2e/web/$f.mjs" web
  echo "::endgroup::"
done
