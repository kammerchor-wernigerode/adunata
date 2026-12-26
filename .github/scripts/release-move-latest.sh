#!/usr/bin/env bash
set -e

image="ghcr.io/${GITHUB_REPOSITORY,,}"
releases=$(gh api "repos/$GITHUB_REPOSITORY/releases" --paginate --jq '.[] | select((.draft or .prerelease) | not) | .tag_name | select(startswith("v")) | ltrimstr("v")')
mapfile -t versions <<< "$releases"
highest=$(node .github/scripts/semver.mjs highest-stable "${versions[@]}")
if [ -z "$highest" ]; then
  echo "No published release is stable, so latest stays where it is."
  exit 0
fi
current=$(skopeo inspect --raw "docker://$image:latest" 2>/dev/null | jq --raw-output '.annotations["org.opencontainers.image.version"] // ""' || true)
if [ "$current" != "$highest" ]; then
  skopeo copy --all --preserve-digests "docker://$image:$highest" "docker://$image:latest"
  echo "latest moved from ${current:-nothing} to $highest."
fi
gh release edit "v$highest" --repo "$GITHUB_REPOSITORY" --latest
if [[ "${TAG#v}" == *-* ]]; then
  echo "${TAG#v} is a pre-release, so latest stays on $highest."
elif [ "$highest" != "${TAG#v}" ]; then
  echo "latest stays on $highest, which is higher than ${TAG#v}."
fi
