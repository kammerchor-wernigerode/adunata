# Proposal

## Why

Adunata carries out a task of a gateway and prescribes parts of the infrastructure. It limits sign-in requests per network address, needs the networks of trusted proxies for that and refuses a public URL with `http://` outside `localhost`. How an instance is reached is the choice of its operator. The change belongs before the first stable release, because a setting can leave a later minor release only after a deprecation. Issue #746 holds the findings.

## What Changes

- **BREAKING** Adunata no longer limits sign-in requests per network address and no longer reads `X-Forwarded-For`. The limit of sign-in links per organizer stays.
- **BREAKING** The setting `http.trusted-proxies`, its variable `ADNT_HTTP_TRUSTED_PROXIES` and the option `services.adunata.http.trustedProxies` are gone. No other setting takes a list, so the configuration file no longer takes arrays.
- `http.public-url` accepts `http://` and `https://` for every host.
- The session cookie follows the scheme of the public URL, so that sign-in works over `http://`. Over `https://` it stays as strict as today.
- The operating guides and the product site recommend a reverse proxy with HTTPS and require none. The guide names what follows from `http://` and shows a rate limit in the proxy as an option.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `instance-configuration`: the public base URL may use HTTP on every host, the trusted proxies are gone and the configuration file takes no list.
- `organizer-access`: the limit per network address is gone, and the session works over HTTP and HTTPS.
- `service-operation`: the guide recommends a reverse proxy, describes operation over HTTP and shows an optional rate limit.
- `instance-settings`: two requirements no longer name the trusted proxies.
- `local-mode`: the sentence about the limit per network address goes, and a scenario covers a public URL with HTTP on another host.
- `product-site`: the second page recommends a reverse proxy instead of listing it as a need.

## Impact

- Server: `server/access/adapters/`, `server/src/configuration.rs`, `server/src/access.rs`, `server/src/api.rs`, `server/src/main.rs`, `server/src/serving.rs` and `server/src/config_command.rs`
- NixOS module and its test: `nix/module.nix`, `nix/test.nix` and `nix/guide/nginx.nix`
- Deployment example: `deploy/systemd/adunata.env.example`
- Documentation: `docs/operating/`, `docs/arc42/` and a new record that supersedes parts of ADR 0010
- Product site: `site/src/pages/selbst-betreiben.astro` and `site/src/pages/llms.txt.ts`
- Operators who set the trusted proxies remove the setting. A variable causes a warning, a key in the configuration file stops the start and the option of the NixOS module stops the build.
- No new dependency, no migration and no change to the API or the client
