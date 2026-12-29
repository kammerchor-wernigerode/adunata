#!/usr/bin/env bash
# Adunata's checks up to integration. Exit 0 only when the branch is fit to review.
#
# The factory's gate runs this script from the main checkout with a job's worktree as the
# working directory. People run it from the root of their checkout before a push.
# With Nix it builds the flake target `integration`, which sees only files that Git tracks.
# Without Nix it runs the checks of that target that need no Nix, one by one, and needs the
# services of compose.yaml. CONTRIBUTING.md names the checks that only Nix runs.
set -euo pipefail

if command -v nix >/dev/null 2>&1; then
  system=$(nix eval --impure --raw --expr builtins.currentSystem)
  exec nix build --print-build-logs --no-link ".#checks.$system.integration"
fi

python3 dev/markdown_links.py
python3 dev/comments.py
python3 dev/structure.py
python3 dev/next_schema.py
python3 -m unittest discover --start-directory dev --pattern 'test_*.py'
(
  cd client
  pnpm install --frozen-lockfile
  pnpm run lint
  pnpm run lint:editorconfig
  pnpm run lint:licenses
  pnpm run lint:peers
)
(
  cd server
  cargo fmt --check
  cargo clippy --workspace --all-targets
  cargo deny check bans licenses sources
)
(cd client && pnpm run build)
(
  cd server
  cargo about generate --frozen --fail about.hbs >> ../client/dist/licenses.txt
  cargo build --workspace
  cargo test --workspace --lib --bins -- --skip integration::
)
(cd client && pnpm test)
(
  cd server
  cargo test --workspace --lib --bins -- integration::
  cargo test --test startup
)
(
  cd client
  pnpm run test:integration
  pnpm run check:generated
)
node --test .github/scripts/*.test.mjs
