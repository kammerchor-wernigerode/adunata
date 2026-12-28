#!/usr/bin/env bash
set -e

scripts=$(cd "$(dirname "$0")" && pwd)
cd "$RUNNER_TEMP/release"
tagged=$(gh api "repos/$GITHUB_REPOSITORY/commits/$TAG" --jq .sha)
if [ "$tagged" != "$COMMIT" ]; then
  echo "The tag $TAG moved from $COMMIT to $tagged after the checks."
  exit 1
fi
notes=$RUNNER_TEMP/notes.md
createDraft() {
  "$scripts/release-tag-notes.sh" "$notes"
  prerelease=$([[ "$VERSION" == *-* ]] && echo --prerelease || true)
  notesFile=$([ -s "$notes" ] && echo "--notes-file=$notes" || true)
  gh release create "$TAG" --repo "$GITHUB_REPOSITORY" --draft --verify-tag --generate-notes --latest=false $prerelease $notesFile ./*
}

if ! state=$(gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json isDraft --jq .isDraft 2>&1); then
  if ! grep --quiet 'release not found' <<< "$state"; then
    echo "$state"
    exit 1
  fi
  createDraft
elif [ "$state" = true ]; then
  gh release delete "$TAG" --repo "$GITHUB_REPOSITORY" --yes
  createDraft
elif [ "$(gh api "repos/$GITHUB_REPOSITORY/releases/tags/$TAG" --jq '.assets[] | "\(.name) \(.digest)"' | sort)" = "$(sha256sum ./* | sed 's|^\([0-9a-f]*\)  \./\(.*\)$|\2 sha256:\1|' | sort)" ]; then
  echo "The release $TAG is published already with the checked files."
  "$scripts/release-tag-notes.sh" "$notes"
  body=$(gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json body --jq .body)
  own=$(tr -d '\r' <<< "$body" | sed -E "/^(## What's Changed|\*\*Full Changelog\*\*)/,\$d")
  if [ -s "$notes" ] && [ "$own" != "$(tr -d '\r' < "$notes")" ]; then
    echo "::warning::The release $TAG is public with another text of \"Before you update\" than its tag holds now. Edit the release by hand."
  fi
else
  echo "The release $TAG is published already, but its files differ from the checked archives. Fix the mistake on main and publish a new version, as \"Correct a mistake\" in docs/maintenance/releases.md says."
  exit 1
fi
