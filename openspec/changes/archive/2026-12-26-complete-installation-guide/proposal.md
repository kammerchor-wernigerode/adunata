# Proposal

## Why

A person who installs Adunata for the first time needs steps that `docs/operating/installation.md` leaves out: a proxy that works, a database for the release binary and commands that reach the settings and passwords of the service. Without them the operator guesses, and a wrong guess weakens the limit on sign-in requests or installs migrations of no release.

## What Changes

- The guide gains a complete example for Caddy with HTTPS, the forwarded address of the client and `Strict-Transport-Security`. It says what goes wrong when the forwarded address is missing.
- The guide creates the database and its user before the first start of the release binary.
- The guide gives complete commands for `grant-organizer` and `config` for NixOS, the container and the release binary, for a running service and for a service that is down.
- The guide says that Adunata needs a direct connection to PostgreSQL or a pooler that keeps one session per client connection.
- The example for NixOS follows the tag of a release, and the guide says how to move to the next one.
- The NixOS VM test takes the commands, the Caddyfile and the steps for the database from the guide and runs them. CI runs it when the guide changes.

Adunata itself behaves as before.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: adds requirements for what the installation guide gives an operator: the reverse proxy, the database of the release binary, the commands for each way of installing, the connection to PostgreSQL and the release that NixOS follows.

## Impact

- `docs/operating/installation.md`
- `nix/test.nix`, which reads the guide
- `.github/workflows/ci.yaml` and `docs/maintenance/ci.md`, because a change to the guide now needs the VM test
- `docs/arc42/07-deployment-view.md` and `docs/arc42/08-cross-cutting-concepts.md`
- Caddy and Docker from nixpkgs run in the VM test only. Adunata ships neither.
