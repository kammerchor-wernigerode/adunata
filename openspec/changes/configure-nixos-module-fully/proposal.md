# Proposal

## Why

The configuration reference documents the name of the ensemble and a configuration file, but the NixOS module has an option for neither. An operator has to reach around the module through `systemd.services.adunata.environment`, which no guide mentions, and nothing notices when the next setting is missing too.

## What Changes

- The NixOS module gets the option `services.adunata.ensemble.name`.
- The NixOS module gets the option `services.adunata.configFile` for the path of a configuration file. The service can read a file that only root may read.
- The options for the retention periods lose their default in the module, so that the periods in the file apply. The server applies the same defaults.
- A check fails when the configuration reference names a setting that the module neither sets nor lists as an exception with a reason. It names the setting.
- Four settings are such exceptions. The two plain passwords would end up readable by every local user, and the module's service refuses to start with either setting of mail confinement.
- The installation guide describes both options.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `service-operation`: the NixOS module covers the settings of the configuration reference and accepts a configuration file.

## Impact

- `nix/module.nix` and the NixOS VM test in `nix/test.nix`
- A new test in `dev/`, which `factory/checks.sh` and the flake check `scriptTests` already pick up
- `docs/operating/installation.md`, `docs/arc42/07-deployment-view.md`, `docs/maintenance/ci.md` and `CONTRIBUTING.md`
- No new dependency. The server, the client, the image and the example unit stay as they are. An existing NixOS configuration keeps its behaviour, because both options are unset by default.
