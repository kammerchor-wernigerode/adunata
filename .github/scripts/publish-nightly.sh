#!/usr/bin/env bash
set -euo pipefail

image="ghcr.io/${GITHUB_REPOSITORY,,}"

has_index() {
  local output
  if output=$(skopeo inspect --raw "docker://$image:sha-$1" 2>&1); then return 0; fi
  if grep --quiet --ignore-case --extended-regexp 'manifest unknown|name unknown|not found' <<< "$output"; then return 1; fi
  echo "$output"
  echo "The registry gave no clear answer whether $image:sha-$1 exists."
  exit 1
}

newest=$(gh api "repos/$GITHUB_REPOSITORY/commits/main" --jq .sha)
until [ -z "$newest" ] || has_index "$newest"; do
  newest=$(gh api "repos/$GITHUB_REPOSITORY/commits/$newest" --jq '.parents[0].sha // ""')
done
if [ -z "$newest" ]; then
  echo "No commit on the first-parent history of main has an index."
  exit 1
fi

current=$(skopeo inspect --raw "docker://$image:nightly" 2>/dev/null | jq --raw-output '.annotations["org.opencontainers.image.revision"] // ""' || true)
if [ "$current" = "$newest" ]; then
  echo "nightly points to $newest already."
else
  skopeo copy --all --preserve-digests "docker://$image:sha-$newest" "docker://$image:nightly"
  echo "nightly moved from ${current:-nothing} to $newest."
fi

docker logout ghcr.io
if ! skopeo inspect --raw --no-creds "docker://$image:nightly" > /dev/null; then
  echo "Nobody can pull $image:nightly without credentials. Make the package public in its settings on GitHub."
  exit 1
fi
