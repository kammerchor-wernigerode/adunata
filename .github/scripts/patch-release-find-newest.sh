#!/usr/bin/env bash
set -euo pipefail

releases=$(gh api "repos/$GITHUB_REPOSITORY/releases" --paginate --jq '.[] | select(.draft | not) | .tag_name | select(startswith("v")) | ltrimstr("v")')
mapfile -t versions <<< "$releases"
version=$(node .github/scripts/semver.mjs newest-release "${versions[@]}")
if [ -z "$version" ]; then
  echo "No release is published, so there is nothing to check."
else
  echo "The newest release is $version."
fi
echo "version=$version" >> "$GITHUB_OUTPUT"
