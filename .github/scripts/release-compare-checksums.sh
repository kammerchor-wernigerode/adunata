#!/usr/bin/env bash
set -e

cd "$RUNNER_TEMP/release"
for system in x86_64-linux aarch64-linux; do
  expected=$(jq --raw-output ".annotations[\"de.kammerchor-wernigerode.adunata.archive.$system.sha256\"]" "$GITHUB_WORKSPACE/index.json")
  actual=$(sha256sum "adunata-$system.tar.gz" | cut --delimiter=' ' --fields=1)
  if [ "$actual" != "$expected" ]; then
    echo "adunata-$system.tar.gz has the checksum $actual, but the index names $expected."
    exit 1
  fi
  sha256sum --check "adunata-$system.tar.gz.sha256" "adunata-$system.cdx.json.sha256"
done
cat adunata-*.tar.gz.sha256 adunata-*.cdx.json.sha256 > SHA256SUMS
rm ./*.sha256
ls -l
