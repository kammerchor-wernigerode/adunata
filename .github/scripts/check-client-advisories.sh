#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
checkout=$1
mode=${2:-}
report=$(mktemp)

with_tools() {
  nix shell --inputs-from "$root" nixpkgs#pnpm nixpkgs#nodejs_26 --command "$@"
}

cd "$checkout/client"
with_tools pnpm audit --json > "$report" || true
with_tools node "$root/client/scripts/check-advisories.mjs" "$report" "$mode"
