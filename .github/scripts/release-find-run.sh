#!/usr/bin/env bash
set -e

image="ghcr.io/${GITHUB_REPOSITORY,,}"
if ! skopeo inspect --raw "docker://$image:sha-$COMMIT" > index.json; then
  echo "$image:sha-$COMMIT does not exist, so no run of CI passed every check for $COMMIT and published its image."
  exit 1
fi
run=$(jq --raw-output '.annotations["de.kammerchor-wernigerode.adunata.ci-run"]' index.json)
origin=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run" --jq '[(.path | sub("@.*$"; "")), .event, .head_branch, .head_sha, .conclusion, .head_repository.full_name] | join(" ")')
if [ "$origin" != ".github/workflows/ci.yaml push main $COMMIT success $GITHUB_REPOSITORY" ]; then
  echo "The index $image:sha-$COMMIT names the run $run, which is no successful run of CI for a push of $COMMIT to main: $origin"
  exit 1
fi
artifacts=$(gh api "repos/$GITHUB_REPOSITORY/actions/runs/$run/artifacts" --paginate --jq '.artifacts[] | select(.expired | not) | .name')
for system in x86_64-linux aarch64-linux; do
  if ! grep --quiet --line-regexp "release-$system" <<< "$artifacts"; then
    echo "The run $run of CI no longer holds release-$system. A new build would give other bytes than the published image, so a new commit that raises the version is needed."
    exit 1
  fi
done
echo "run=$run" >> "$GITHUB_OUTPUT"
echo "index=sha256:$(sha256sum index.json | cut --delimiter=' ' --fields=1)" >> "$GITHUB_OUTPUT"
