#!/usr/bin/env bash
set -e

image="ghcr.io/${GITHUB_REPOSITORY,,}"
index=$(skopeo inspect --raw "docker://$image@$INDEX")
mapfile -t annotations < <(jq --raw-output '.annotations | to_entries[] | "--annotation=index:\(.key)=\(.value)"' <<< "$index")
mapfile -t manifests < <(jq --raw-output --arg image "$image" '.manifests[] | "\($image)@\(.digest)"' <<< "$index")
docker buildx imagetools create --tag "$image:$VERSION" \
  "${annotations[@]}" "--annotation=index:org.opencontainers.image.version=$VERSION" \
  "${manifests[@]}"
skopeo inspect --raw "docker://$image:$VERSION" | jq .
