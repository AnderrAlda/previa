#!/usr/bin/env bash
# Prints the Expo Go download for the installed Expo SDK: expo-go-url.sh androidClientUrl|iosClientUrl
set -euo pipefail
MOBILE=$(cd "$(dirname "$0")/../.." && pwd)
sdk=$(node -p "require(require.resolve('expo/package.json', { paths: ['$MOBILE'] })).version.split('.')[0] + '.0.0'")
curl -fsSL https://api.expo.dev/v2/versions/latest |
  node -e 'const v = JSON.parse(require("fs").readFileSync(0)).data.sdkVersions[process.argv[1]]?.[process.argv[2]];
    if (!v) throw new Error(`no ${process.argv[2]} for SDK ${process.argv[1]}`); console.log(v)' "$sdk" "$1"
