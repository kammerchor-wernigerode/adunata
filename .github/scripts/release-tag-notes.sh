#!/usr/bin/env bash
set -eo pipefail

notes=$1
: > "$notes"
if [[ ! "$VERSION" =~ ^[0-9]+\.[0-9]+\.0(-.*)?$ ]]; then
  exit 0
fi
if ! object=$(gh api "repos/$GITHUB_REPOSITORY/git/ref/tags/$TAG" --jq '"\(.object.type) \(.object.sha)"' 2>&1); then
  if [ "$GITHUB_EVENT_NAME" != push ] && grep --quiet 'HTTP 404' <<< "$object"; then
    echo "::notice::$VERSION is a minor release. Push $TAG as an annotated tag whose message is the text of \"Before you update\"."
    exit 0
  fi
  echo "$object"
  exit 1
fi
read -r type sha <<< "$object"
message=
if [ "$type" = tag ]; then
  message=$(gh api "repos/$GITHUB_REPOSITORY/git/tags/$sha" --jq .message | sed -E '/^-----BEGIN ((PGP|SSH) SIGNATURE|SIGNED MESSAGE)-----$/,$d')
fi
if [ -z "${message//[[:space:]]/}" ]; then
  echo "The tag $TAG has no message of its own, but a minor release needs the text of \"Before you update\". Delete the tag and push an annotated one:"
  echo "git push --delete origin $TAG && git tag --delete $TAG"
  echo "git tag --annotate --cleanup=whitespace --file <file with the text> $TAG $COMMIT && git push origin $TAG"
  exit 1
fi
printf '## Before you update\n\n%s\n' "$message" > "$notes"
