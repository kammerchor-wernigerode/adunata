#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../.."

docker load --input "$1"
docker compose --project-name adunata-image up --detach --wait postgres
docker run --detach --name adunata --network host \
  --env ADNT_HTTP_LISTEN_ADDRESS=127.0.0.1:8080 \
  --env ADNT_HTTP_PUBLIC_URL=http://localhost:8080 \
  --env ADNT_DATABASE_URL=postgres://adunata:adunata@127.0.0.1:5432/adunata \
  --env ADNT_SMTP_HOST=127.0.0.1 \
  --env ADNT_SMTP_ENCRYPTION=none \
  --env 'ADNT_MAIL_SENDER=Adunata <adunata@example.org>' \
  --env ADNT_LOCALIZATION_TIME_ZONE=Europe/Berlin \
  adunata:latest
timeout 60 sh -c 'until docker exec adunata adunata healthcheck; do sleep 1; done'
