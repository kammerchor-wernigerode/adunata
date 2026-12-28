# Deployment view

Every deployment has the same parts. A reverse proxy terminates HTTPS and forwards to Adunata. Adunata talks to PostgreSQL and to the ensemble's mail server. Only the way Adunata itself runs differs. The [installation guide](../operating/installation.md) describes the steps for operators.

```mermaid
flowchart LR
  browser[Browser] -- HTTPS --> proxy[Reverse proxy]
  subgraph host[Server of the ensemble]
    proxy -- HTTP --> adunata[Adunata]
    adunata -- PostgreSQL protocol --> postgres[(PostgreSQL)]
  end
  adunata -- SMTP --> mail[Mail server]
```

|Element|Description|
|-|-|
|Browser|Loads the client from Adunata and calls its API through the proxy.|
|Reverse proxy|Terminates HTTPS, for example Caddy or nginx. Adunata itself listens on plain HTTP, by default on `127.0.0.1:8080`, and does not set `Strict-Transport-Security`, so the proxy sets it. Adunata trusts the proxy's `X-Forwarded-For` header only when the connection comes from a network in `ADNT_HTTP_TRUSTED_PROXIES`, by default the loopback addresses. The [installation guide](../operating/installation.md#reverse-proxy) has an example.|
|Adunata|One process that runs the server with the embedded client, see the [building block view](05-building-block-view.md) and the [process model](08-cross-cutting-concepts.md#process-model).|
|PostgreSQL|Holds all data. Often on the same host, reached through its Unix socket. Adunata connects directly or through a pooler that keeps one session for each connection, because the [lock for migrations](08-cross-cutting-concepts.md#persistence-and-migrations) belongs to a session.|
|Mail server|The ensemble's existing mail server or hosting account. The [mail delivery](08-cross-cutting-concepts.md#mail-delivery) concept describes the encryption.|

## Ways to run Adunata

|Way|Artifact|How it runs|
|-|-|-|
|NixOS|The module `nixosModules.default` of the flake|A systemd service with a dynamic user and a hardened sandbox. It can create a local database and connects to it through the Unix socket. Passwords and an optional configuration file arrive as systemd credentials. systemd restarts the service with the restart policy of [ADR 0019](../decisions/0019-exit-statuses-from-sysexits-for-a-failed-start.md). The proxy runs on the same host, so the default trusted proxies fit.|
|Container|The OCI image `ghcr.io/kammerchor-wernigerode/adunata`|An unprivileged process listening on port 8080, configured through environment variables and secret files or optionally through a configuration file. It brings its own trust store for the mail server and the database, see [certificate authorities](../operating/configuration.md#certificate-authorities). The file of a private authority of the database is mounted read-only and named in `sslrootcert`. A proxy on the host reaches it through the gateway of the container network, which `ADNT_HTTP_TRUSTED_PROXIES` names.|
|Other Linux distributions|The release archive with a binary for glibc 2.34 or newer|The example systemd unit with the same sandbox and restart policy as on NixOS. Settings come from `/etc/adunata/adunata.env` and passwords from credential files. The proxy runs on the same host, so the default trusted proxies fit.|

The flake builds all three from the same source, see [ADR 0005](../decisions/0005-nix-flake-as-build-definition.md). The image and the release archive carry the same binary, built against glibc from nixpkgs. The release archive loads glibc and libgcc_s of the distribution, see [ADR 0015](../decisions/0015-release-binary-linked-against-glibc.md). The NixOS module runs a build against the nixpkgs of its host. The image and the release archive exist for `x86_64` and `aarch64`. [ADR 0021](../decisions/0021-published-artifacts-their-tags-and-the-project-version.md) defines which commits and releases publish them and under which tags, and [ADR 0035](../decisions/0035-image-tag-for-each-minor-version.md) adds the tag of a minor version. Every instance serves the license notices of its third-party code at `/licenses.txt` and `/licenses-rust.html`, and the release archive carries both files. The image carries them in `/share/licenses` next to the license text of Adunata, with the license texts and a reference to the source of each package from nixpkgs in the image, see [ADR 0017](../decisions/0017-third-party-notices-in-every-artifact.md). The release archive and the image each carry their SBOM next to these notices, and attestations on GitHub cover both, see [ADR 0032](../decisions/0032-sbom-and-attestations-for-published-artifacts.md).
