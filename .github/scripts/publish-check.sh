#!/usr/bin/env bash
set -euo pipefail

image="ghcr.io/${GITHUB_REPOSITORY,,}"

decide() {
  printf 'has_artifacts=%s\nneeds_image=%s\n' "$1" "$2" >> "$GITHUB_OUTPUT"
  exit 0
}

package_is_missing() {
  local response
  response=$(gh api "orgs/$GITHUB_REPOSITORY_OWNER/packages/container/${image##*/}" 2>&1 || true)
  grep --quiet 'HTTP 404' <<< "$response"
}

artifacts=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$RUN_ID/artifacts" --paginate --jq '.artifacts[] | select(.expired | not) | .name')
missing=()
for name in image-x86_64-linux image-aarch64-linux release-x86_64-linux release-aarch64-linux; do
  grep --quiet --line-regexp "$name" <<< "$artifacts" || missing+=("$name")
done
if [ "${#missing[@]}" = 4 ]; then
  echo "The run $RUN_ID of CI holds no artifacts, so it built nothing to publish."
  decide false false
fi

if output=$(skopeo inspect --raw "docker://$image:sha-$COMMIT" 2>&1); then
  echo "$image:sha-$COMMIT exists already and stays as it is."
  decide true false
fi
if [ "${#missing[@]}" != 0 ]; then
  echo "The run $RUN_ID of CI no longer holds ${missing[*]}, so $COMMIT gets no index. The next push to main that passes CI publishes its own commit, and nightly moves there."
  exit 1
fi
if grep --quiet --ignore-case --extended-regexp 'manifest unknown|name unknown|not found' <<< "$output"; then
  decide true true
fi
if grep --quiet --ignore-case 'denied' <<< "$output" && package_is_missing; then
  echo "The package ${image##*/} does not exist yet, so this run creates it."
  decide true true
fi
echo "$output"
echo "The registry gave no clear answer whether $image:sha-$COMMIT exists."
exit 1
