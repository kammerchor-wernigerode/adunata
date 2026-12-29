#!/usr/bin/env bash
set -euo pipefail

root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
checkout=$1

cd "$checkout/server"
nix shell --inputs-from "$root" nixpkgs#cargo nixpkgs#rustc nixpkgs#cargo-deny --command \
  cargo-deny --locked --config "$root/server/deny.toml" check advisories
