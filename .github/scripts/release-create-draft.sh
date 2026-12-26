#!/usr/bin/env bash
set -e

cd "$RUNNER_TEMP/release"
tagged=$(gh api "repos/$GITHUB_REPOSITORY/commits/$TAG" --jq .sha)
if [ "$tagged" != "$COMMIT" ]; then
  echo "The tag $TAG moved from $COMMIT to $tagged after the checks."
  exit 1
fi
if ! state=$(gh release view "$TAG" --repo "$GITHUB_REPOSITORY" --json isDraft --jq .isDraft 2>&1); then
  if ! grep --quiet 'release not found' <<< "$state"; then
    echo "$state"
    exit 1
  fi
  prerelease=$([[ "$VERSION" == *-* ]] && echo --prerelease || true)
  gh release create "$TAG" --repo "$GITHUB_REPOSITORY" --draft --verify-tag --generate-notes --latest=false $prerelease ./*
elif [ "$state" = true ]; then
  gh release upload "$TAG" --repo "$GITHUB_REPOSITORY" --clobber ./*
elif [ "$(gh api "repos/$GITHUB_REPOSITORY/releases/tags/$TAG" --jq '.assets[] | "\(.name) \(.digest)"' | sort)" = "$(sha256sum ./* | sed 's|^\([0-9a-f]*\)  \./\(.*\)$|\2 sha256:\1|' | sort)" ]; then
  echo "The release $TAG is published already with the checked files."
else
  echo "The release $TAG is published already, but its files differ from the checked archives. Fix the release by hand."
  exit 1
fi
