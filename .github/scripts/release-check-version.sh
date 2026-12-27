#!/usr/bin/env bash
set -e

versionAt() {
  case $2 in
    server/Cargo.toml) git show "$1:$2" | python3 -c 'import sys, tomllib; print(tomllib.load(sys.stdin.buffer).get("workspace", {}).get("package", {}).get("version", ""))' ;;
    server/Cargo.lock) git show "$1:$2" | python3 -c 'import sys, tomllib; print(next((p["version"] for p in tomllib.load(sys.stdin.buffer).get("package", []) if p["name"] == "adunata"), ""))' ;;
    client/package.json) git show "$1:$2" | jq --raw-output .version ;;
  esac
}
if [[ "$TAG" != v* ]]; then
  echo "The tag $TAG does not start with v, so pushing it would not start a release."
  exit 1
fi
version=${TAG#v}
for file in server/Cargo.toml server/Cargo.lock client/package.json; do
  found=$(versionAt "$COMMIT" "$file")
  if [ "$found" != "$version" ]; then
    echo "The tag $TAG names version $version, but $file of $COMMIT names ${found:-no version}."
    exit 1
  fi
done
previous=$(versionAt "$COMMIT^1" server/Cargo.toml)
status=0
node .github/scripts/semver.mjs greater "$version" "$previous" || status=$?
if [ "$status" = 1 ]; then
  echo "The commit $COMMIT does not raise the version above $previous of its first parent. Tag the commit that raises the version to $version."
  exit 1
elif [ "$status" != 0 ]; then
  echo "The version $version of $COMMIT or ${previous:-the missing version} of its first parent is no valid version."
  exit 1
fi
echo "version=$version" >> "$GITHUB_OUTPUT"
