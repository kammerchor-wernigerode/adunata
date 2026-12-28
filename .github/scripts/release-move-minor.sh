#!/usr/bin/env bash
set -e

image="ghcr.io/${GITHUB_REPOSITORY,,}"
releases=$(gh api "repos/$GITHUB_REPOSITORY/releases" --paginate --jq '.[] | select((.draft or .prerelease) | not) | .tag_name | select(startswith("v")) | ltrimstr("v")')
mapfile -t versions <<< "$releases"
highest=$(node .github/scripts/semver.mjs highest-patch "$MINOR" "${versions[@]}")
if [ -z "$highest" ]; then
  echo "No published release of $MINOR is stable, so the tag $MINOR stays where it is."
  exit 0
fi
current=$(skopeo inspect --raw "docker://$image:$MINOR" 2>/dev/null | jq --raw-output '.annotations["org.opencontainers.image.version"] // ""' || true)
if [ "$current" != "$highest" ]; then
  skopeo copy --all --preserve-digests "docker://$image:$highest" "docker://$image:$MINOR"
  echo "$MINOR moved from ${current:-nothing} to $highest."
fi
if [ "$highest" != "${TAG#v}" ]; then
  echo "$MINOR stays on $highest, which is higher than ${TAG#v}."
fi
