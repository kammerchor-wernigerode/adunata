# Proposal

## Why

Adunata names itself in the SMTP command `EHLO` with the host name of the system, which is often a single label and in a container the container ID by default. A relay that knows its senders by network address can expect a fully qualified name or a domain of the customer there. Today an operator can only change the host name of the system or the container.

## What Changes

- A new optional setting holds the name for `EHLO`: `hello-name` in the table `smtp`, `ADNT_SMTP_HELLO_NAME` in the environment and `services.adunata.smtp.helloName` in the NixOS module.
- Without the setting, Adunata sends the same name as today.
- Adunata refuses to start when the value is neither a domain name nor an address literal.
- The configuration reference describes the setting, the name without it and when an operator needs it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: the configuration of the mail server gains an optional name for `EHLO`, and a new requirement says which name the mail server receives.
- `instance-configuration`: a new requirement says which values the setting takes.

## Impact

- Server: `server/src/configuration.rs`, `server/src/delivery.rs` and `server/delivery/adapters/src/mailer.rs`
- NixOS module: `nix/module.nix` and its test in `nix/test.nix`
- Documentation: `docs/operating/configuration.md` and `docs/arc42/08-cross-cutting-concepts.md`
- No new dependency, no migration and no change to the API or the client
