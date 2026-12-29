#!/usr/bin/env bash
set -euo pipefail

image="ghcr.io/${GITHUB_REPOSITORY,,}"
folder=$(mktemp --directory)

read_sbom() {
  local tag=$1 architecture=$2 target=$3 index digest attestations
  index=$(skopeo inspect --raw "docker://$image:$tag")
  digest=$(jq --raw-output --arg architecture "$architecture" '.manifests[] | select(.platform.architecture == $architecture) | .digest' <<< "$index")
  if [ -z "$digest" ]; then
    echo "The index of $image:$tag names no image for $architecture."
    exit 1
  fi
  if ! attestations=$(gh attestation verify "oci://$image@$digest" --repo "$GITHUB_REPOSITORY" \
    --signer-workflow "$GITHUB_REPOSITORY/.github/workflows/publish.yaml" --source-ref refs/heads/main \
    --predicate-type https://cyclonedx.org/bom --format json); then
    echo "No attestation of the SBOM of $image:$tag for $architecture by the workflow publish on main could be verified."
    exit 1
  fi
  jq '.[0].verificationResult.statement.predicate' <<< "$attestations" > "$target"
  echo "Read the SBOM of $image:$tag for $architecture from the attestation of $digest."
}

for architecture in amd64 arm64; do
  read_sbom "$VERSION" "$architecture" "$folder/release-$architecture.json"
  read_sbom nightly "$architecture" "$folder/nightly-$architecture.json"
done
node .github/scripts/patch-release-runtime.mjs "$folder"
