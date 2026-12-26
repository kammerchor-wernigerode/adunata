#!/usr/bin/env bash
set -e

if ! commit=$(git rev-parse --verify --quiet "refs/tags/$TAG^{commit}") && ! commit=$(git rev-parse --verify --quiet "${COMMIT:-none}^{commit}"); then
  echo "Neither the tag $TAG nor a commit ${COMMIT:-to check} exists."
  exit 1
fi
if ! git merge-base --is-ancestor "$commit" origin/main; then
  echo "The tag $TAG names the commit $commit, which is not on main. Only a commit of main can become a release."
  exit 1
fi
echo "commit=$commit" >> "$GITHUB_OUTPUT"
