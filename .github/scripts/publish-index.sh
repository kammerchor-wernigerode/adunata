#!/usr/bin/env bash
set -euo pipefail

image="ghcr.io/${GITHUB_REPOSITORY,,}"
cd "$RUNNER_TEMP/artifacts"

annotations=(
  "org.opencontainers.image.source=$GITHUB_SERVER_URL/$GITHUB_REPOSITORY"
  "org.opencontainers.image.revision=$COMMIT"
  "org.opencontainers.image.licenses=AGPL-3.0-only"
  "org.opencontainers.image.title=Adunata"
  "org.opencontainers.image.description=Web application for choirs and instrumental ensembles to organize gatherings"
  "org.kammerchor-wernigerode.adunata.ci-run=$RUN_ID"
)
for system in x86_64-linux aarch64-linux; do
  checksum=$(cut --delimiter=' ' --fields=1 "release-$system/adunata-$system.tar.gz.sha256")
  annotations+=("org.kammerchor-wernigerode.adunata.archive.$system.sha256=$checksum")
done
docker buildx imagetools create --tag "$image:sha-$COMMIT" \
  "${annotations[@]/#/--annotation=index:}" \
  "$image:sha-$COMMIT-amd64" "$image:sha-$COMMIT-arm64"
skopeo inspect --raw "docker://$image:sha-$COMMIT" | jq . || true
