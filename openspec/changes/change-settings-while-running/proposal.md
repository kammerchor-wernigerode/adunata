# Proposal

## Why

An operator sets every setting through the environment or the configuration file. A new name of the ensemble or a new retention period therefore needs access to the host and a restart. The organizers who know the right value can neither see nor change it.

## What Changes

- The database becomes a source of settings below the environment and the configuration file and above the defaults. Only `ensemble.name`, `contact.mail`, `legal.privacy-url`, `legal.imprint-url`, `localization.default-language`, `retention.comment-days` and `retention.response-days` can live there. The environment and the configuration file stay complete.
- A setting that the environment or the configuration file sets is locked. Page and command show it and refuse to change it.
- A new page "Settings" at `/settings` shows every organizer the settings with the values that apply, in one panel for each table of the configuration file. It also leads to the list of sections. The entry "Settings" of the header opens it.
- Each table with a changeable setting has a form of its own, such as `/settings/contact`. A locked setting shows a lock that explains itself.
- Every disabled or read-only field of Adunata looks locked. Its fill and its edge take the separator colour.
- A new command `adunata config` reads, writes, removes and lists settings.
- A changed value takes effect without a restart, also in a server that was running when the command wrote it.
- The option `localization.defaultLanguage` of the NixOS module loses its default `en`, so it no longer locks the setting on every instance on NixOS. Without a value anywhere the language stays `en`.

## Capabilities

### New Capabilities

- `instance-settings`: Settings that change while Adunata runs, with their storage in the database, the page "Settings", the forms of its tables and the command `adunata config`.

### Modified Capabilities

- `instance-configuration`: The database joins the sources of the seven settings, and `config` accepts the settings of mail confinement.
- `service-operation`: The options of the NixOS module for the seven settings have no default.
- `ensemble-sections`: The header opens the page "Settings", and its row "Sections" opens the list.
- `user-interface`: A disabled field has a look of its own, and a button with an icon can explain itself in a tooltip.

## Impact

- Server: `configuration.rs`, `main.rs`, `api.rs`, `legal.rs`, `access.rs`, `participation.rs` and `delivery.rs` in `server/src/`, a new module for the settings, one migration, two new error codes in `server/web` and the catalogs in `server/locales/`.
- API: `GET /api/settings` and `PATCH /api/settings`, both for organizers only. The generated client changes with them.
- Client: the route `/settings` with five forms below it, the header, a tooltip from shadcn and the shared fields, which change the look of every form while it saves.
- NixOS: `nix/module.nix` and `nix/test.nix`.
- Documentation: the configuration reference, the installation guide, the guides to backup and personal data and `docs/arc42/`.
- No new dependency.
