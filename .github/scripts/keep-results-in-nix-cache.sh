#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

system=$1
own_results='^/nix/store/[a-z0-9]+-(adunata|check-|vendor-cargo-deps|vm-test-run-adunata).*\.drv$'

paths=$(
  nix path-info --derivation --recursive ".#checks.$system.integration" ".#packages.$system.releaseArchive" ".#checks.$system.nixosVmTest" \
    | { grep --extended-regexp "$own_results" || true; } \
    | xargs --no-run-if-empty nix-store --query --outputs \
    | while read -r output; do if [ -e "$output" ]; then echo "$output"; fi; done
)
if [ -z "$paths" ]; then
  echo "The Nix store holds no result under the names that this script looks for. Adapt them to the derivations of the flake."
  exit 1
fi
mapfile -t results <<< "$paths"
nix build --out-link "$RUNNER_TEMP/result" "${results[@]}"
nix path-info --closure-size --human-readable "${results[@]}"
