#!/usr/bin/env bash
set -euo pipefail

image="ghcr.io/${GITHUB_REPOSITORY,,}"
subjects="$RUNNER_TEMP/subjects.sha256"
essence='{architecture, os, config, rootfs}'
cd "$RUNNER_TEMP/artifacts"

push_image() {
  local archive="image-$1/image-$1.tar.gz" target="$image:sha-$COMMIT-$2" config expected actual digest
  config=$(tar --extract --gzip --to-stdout --file "$archive" manifest.json | jq --raw-output '.[0].Config')
  expected=$(tar --extract --gzip --to-stdout --file "$archive" "$config" | jq --compact-output --sort-keys "$essence")
  skopeo copy --format oci "docker-archive:$archive" "docker://$target"
  actual=$(skopeo inspect --config --raw "docker://$target" | jq --compact-output --sort-keys "$essence")
  if [ "$actual" != "$expected" ]; then
    echo "The registry holds other layers or another configuration for $target than the artifact."
    diff <(jq . <<< "$expected") <(jq . <<< "$actual") || true
    exit 1
  fi
  digest=$(skopeo inspect --format '{{.Digest}}' "docker://$target")
  echo "$2=$digest" >> "$GITHUB_OUTPUT"
  echo "${digest#sha256:}  $image" >> "$subjects"
}

echo "image=$image" >> "$GITHUB_OUTPUT"
push_image x86_64-linux amd64
push_image aarch64-linux arm64
for system in x86_64-linux aarch64-linux; do
  (cd "release-$system" && sha256sum "adunata-$system.tar.gz") >> "$subjects"
done
cat "$subjects"
