#!/usr/bin/env bash
set -e

image="ghcr.io/${GITHUB_REPOSITORY,,}"
verify() {
  local name=$1 artifact=$2 kind=$3 type=$4
  if ! gh attestation verify "$artifact" --repo "$GITHUB_REPOSITORY" \
    --signer-workflow "$GITHUB_REPOSITORY/.github/workflows/publish.yaml" --source-ref refs/heads/main \
    --predicate-type "$type" --format json > attestations.json; then
    echo "No attestation of the $kind of $name by the workflow publish on main could be verified. A commit whose artifacts have none cannot become a release."
    exit 1
  fi
}
verifyBoth() {
  verify "$1" "$2" "build provenance" https://slsa.dev/provenance/v1
  verify "$1" "$2" SBOM https://cyclonedx.org/bom
}
compareAttested() {
  if ! jq --exit-status --slurpfile sbom sbom.cdx.json 'any(.[]; .verificationResult.statement.predicate == $sbom[0])' attestations.json > /dev/null; then
    echo "The attested SBOM of $1 differs from the SBOM inside it."
    exit 1
  fi
}
architectures=$(jq --raw-output '[.manifests[].platform.architecture] | sort | join(" ")' index.json)
if [ "$architectures" != "amd64 arm64" ]; then
  echo "The index names images for ${architectures:-no architecture} instead of one for amd64 and one for arm64."
  exit 1
fi
for architecture in amd64 arm64; do
  digest=$(jq --raw-output --arg architecture "$architecture" '.manifests[] | select(.platform.architecture == $architecture) | .digest' index.json)
  verifyBoth "the image for $architecture" "oci://$image@$digest"
  container=$(docker create --platform "linux/$architecture" "$image@$digest")
  docker cp "$container:/share/licenses/sbom.cdx.json" sbom.cdx.json
  compareAttested "the image for $architecture"
done
for system in x86_64-linux aarch64-linux; do
  archive="$RUNNER_TEMP/release/adunata-$system.tar.gz"
  verifyBoth "adunata-$system.tar.gz" "$archive"
  tar --extract --gzip --to-stdout --file "$archive" sbom.cdx.json > sbom.cdx.json
  if ! cmp sbom.cdx.json "$RUNNER_TEMP/release/adunata-$system.cdx.json"; then
    echo "adunata-$system.cdx.json differs from the SBOM in adunata-$system.tar.gz."
    exit 1
  fi
  compareAttested "adunata-$system.tar.gz"
done
