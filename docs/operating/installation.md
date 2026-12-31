# Installation

Adunata runs as one service next to PostgreSQL and a mail server. A [reverse proxy](#reverse-proxy) with HTTPS in front of it is recommended, but Adunata also runs [without one](#without-a-reverse-proxy). Set `ADNT_HTTP_PUBLIC_URL` to the address that people open in the browser. The database user of Adunata needs the right to create schemas in its database, which the owner of the database has, because Adunata keeps the data of each part in a schema of its own, see [ADR 0028](../decisions/0028-one-process-and-one-database-for-all-contexts.md). The [configuration reference](configuration.md) lists every setting. Adunata checks the certificate of the mail server against the trust store of the host. With `sslmode=verify-ca` or `verify-full` it checks the certificate of the database there too. The host therefore needs a trust store with the authorities of both servers, see [certificate authorities](configuration.md#certificate-authorities).

Connect Adunata directly to PostgreSQL. It keeps at most 20 connections open, so it gains nothing from a connection pooler. If you need one, it has to keep one session of PostgreSQL for each connection of a client. A pooler in transaction or statement mode does not work, because `serve` holds a lock of its session while it migrates and such a pooler hands the next transaction to another session. No pooler is tested.

There are three supported ways to install Adunata. The image and the release binary exist for `x86_64` and `aarch64`. A NixOS test runs each way on `x86_64` in a virtual machine and takes commands from this guide, see [`nix/test.nix`](../../nix/test.nix).

## Requirements

These requirements hold for every way to install Adunata. The GitHub CLI is the exception, because only the verification of the image and of the release binary needs it.

### PostgreSQL

Adunata supports PostgreSQL 15 and newer. It does not support a version that the PostgreSQL project [no longer supports](https://www.postgresql.org/support/versioning/). Support for PostgreSQL 15 therefore ends on 2027-11-11, also before a release of Adunata raises the oldest version. An older version may work, but it is neither tested nor supported.

### Mail server

Adunata sends every mail through a mail server that you name in its settings. Organizers sign in with a link from a mail, so nobody can sign in without a working mail server.

### Reverse proxy as a recommendation

See [Reverse proxy](#reverse-proxy) for the recommended setup and the tasks that Adunata leaves to it.

### Browsers

Adunata supports the current versions of Firefox, Chrome, Safari and Edge, on desktop and on phones. The build of the client follows the rule [Baseline Widely Available](https://web.dev/baseline). The stylesheet needs a newer Firefox than that rule. These are the oldest versions that the client is built for:

|Browser|Oldest version|
|-|-|
|Chrome and Edge|111|
|Firefox|128|
|Safari, also on iOS|16.4|

The automated tests in a browser run in Chromium only.

### GitHub CLI

The commands under [Container](#container) and [Release binary](#release-binary) that verify a download need the [GitHub CLI](https://cli.github.com/) in version 2.102.0 or newer. Older versions do not compare the workflow and the branch of an attestation exactly.

Only some of these checks need a sign-in to GitHub with `gh auth login`:

|Check|Without a sign-in|
|-|-|
|Attestation of the image or of the release archive|Possible with the commands that pass `--bundle`. They also need `curl` and `jq`.|
|`gh release verify` and `gh release verify-asset` for the release archive|Not possible|

A sign-in leaves a token of your account on the host. The commands with `--bundle` leave none.

Keep `--repo`, `--signer-workflow` and `--source-ref` in the commands with `--bundle`, because the file with the attestations alone does not prove which workflow published the download. Keep the header `X-GitHub-Api-Version` too, because newer versions of the API leave out the field `bundle` that the commands read. GitHub sometimes sends that field empty. The file then holds `null` and the verification fails with `bundle content could not be parsed` and `unexpected token null`. Run the commands again in that case. If the error stays, use a [file from another machine](#release-binary) where someone is signed in.

## NixOS

The module builds Adunata from source on the machine that builds the system, because no binary cache holds the result. On an ARM server with 2 cores and 4 GB of memory, a build needs about 15 minutes with its downloads. It needs about 1 GB of memory and can push other running services into swap. The downloads are about 630 MB and take 3.1 GB in the Nix store. Another server needs other values. The build runs again for each new version of Adunata. It also runs again when an update of the nixpkgs of your system changes the Rust compiler or another build tool, even if Adunata stays the same. A small server can [use the release binary](#release-binary-on-nixos) instead.

Add Adunata to the inputs of your system flake and import its module. Replace `v<version>` with the tag of the newest release, which the [list of releases](https://github.com/kammerchor-wernigerode/adunata/releases) names. This way of installing needs a release, so it does not work while the list is empty:

```nix
{
  inputs.adunata.url = "github:kammerchor-wernigerode/adunata/v<version>";

  outputs = { nixpkgs, adunata, ... }: {
    nixosConfigurations.server = nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        adunata.nixosModules.default
        {
          services.adunata = {
            enable = true;
            http.publicUrl = "https://adunata.example.org";
            localization.timeZone = "Europe/Berlin";
            mail.sender = "Adunata <adunata@example.org>";
            smtp = {
              host = "mail.example.org";
              username = "adunata@example.org";
              passwordFile = "/run/secrets/adunata-smtp";
            };
          };
        }
      ];
    };
  };
}
```

On a server with a 64-bit ARM processor, set `system` to `aarch64-linux`.

The input names a release and not `main`, because `main` can hold database migrations of no release. `nix flake update` therefore stays on that release. To move to the next one, read [Updates](#updates), put its tag from the [list of releases](https://github.com/kammerchor-wernigerode/adunata/releases) into the input and rebuild the system.

The module builds Adunata with the nixpkgs of the system that imports it, whether or not your flake sets `inputs.adunata.inputs.nixpkgs.follows = "nixpkgs"`. With this line, the lock file of your system holds no separate nixpkgs for Adunata. CI tests Adunata only with the nixpkgs that the flake of Adunata pins, so a build with another nixpkgs is not tested.

By default the module creates a local PostgreSQL database named `adunata` and connects through its Unix socket without a password. Set `services.adunata.database.createLocally = false` and `services.adunata.database.url` to use another database. The module does not choose the version of the local PostgreSQL. NixOS derives it from `system.stateVersion`, so a host with an old value can get a version that the [requirements](#postgresql) exclude. Set `services.postgresql.package` to a supported version then. If the host already has a PostgreSQL database, first move its data as the [NixOS manual](https://nixos.org/manual/nixos/stable/#module-services-postgres-upgrading) describes, because the new version starts with an empty data directory. The module passes password files to the service as systemd credentials, so the service user never reads them directly.

Adunata listens on `127.0.0.1:8080` by default. Set `services.adunata.http.listenAddress` to change the address, for example to `127.0.0.1:8081` when another service uses port 8080. The [reverse proxy](#reverse-proxy) has to forward to the same port.

Set `services.adunata.ensemble.name` to show the name of your ensemble in the header and the browser tab in place of "Adunata", and in mails. The name is public.

Set `services.adunata.configFile` to the path of a [configuration file](configuration.md#configuration-file) to take settings from it. An option of the module wins over the same key in the file, even when the option only has its default. So these keys have no effect in the file: `public-url` and `listen-address` in `http`, `url` in `database`, `host`, `port` and `encryption` in `smtp`, `sender` and `retry-hours` in `mail` and `time-zone` in `localization`. The options for the [settings that can change while Adunata runs](configuration.md#settings-in-the-database) have no default. So the file, the page and `adunata config` can set them unless you set the option. An option with an empty value would lose against the file, so NixOS refuses to build a configuration that has such an option next to the file. The module passes the file as a systemd credential too, so it may belong to root with mode `0600`. Write the path of a file with a secret as a string, such as `"/etc/adunata/adunata.toml"`. A path without quotes copies the file into the Nix store, where every local user can read it. Name password files in `services.adunata.database.passwordFile` and `services.adunata.smtp.passwordFile` and not in the file, because the service user may not be able to read a path that the file names. After a change to the file, run `systemctl restart adunata`, because NixOS does not notice the change. A message in the log that names `/run/credentials/adunata.service/configuration` means this file.

The service runs as a dynamic user with a hardened sandbox. `systemctl status adunata` shows its state and `journalctl -u adunata` its logs.

systemd restarts the service five seconds after a failure, but not after status 65 or 78, see [Commands](#commands). The module sets this policy, so override it with `lib.mkForce`. For example, add this module to `modules` to restart after 65 too:

```nix
{ lib, ... }:
{
  systemd.services.adunata.serviceConfig.RestartPreventExitStatus = lib.mkForce "78";
}
```

### Release binary on NixOS

The module can run the binary of a release instead of building one. That needs no compiler, but you maintain a version and its hashes. The binary expects the dynamic linker of an ordinary Linux distribution, so a package has to adapt it to NixOS. Save this package as `adunata.nix` next to your system flake and add it to Git:

```nix
{
  stdenv,
  fetchurl,
  autoPatchelfHook,
}:
let
  inherit (stdenv.hostPlatform) system;
  hashes = {
    x86_64-linux = "<hash of adunata-x86_64-linux.tar.gz>";
    aarch64-linux = "<hash of adunata-aarch64-linux.tar.gz>";
  };
in
stdenv.mkDerivation (finalAttrs: {
  pname = "adunata";
  version = "<version>";
  src = fetchurl {
    url = "https://github.com/kammerchor-wernigerode/adunata/releases/download/v${finalAttrs.version}/adunata-${system}.tar.gz";
    sha256 = hashes.${system};
  };
  sourceRoot = ".";
  nativeBuildInputs = [ autoPatchelfHook ];
  buildInputs = [ stdenv.cc.cc.lib ];
  installPhase = "install -D adunata $out/bin/adunata";
  meta.mainProgram = "adunata";
})
```

Replace `<version>` with the version of the release, without the `v` of its tag. Download the archive for your architecture and check it as [Release binary](#release-binary) describes. Only then copy its hash from `SHA256SUMS`. The package needs the hash of your architecture only, so you can remove the other line.

Then add this module to `modules`:

```nix
{ pkgs, ... }:
{
  services.adunata.package = pkgs.callPackage ./adunata.nix { };
}
```

The input `adunata` still provides the module, so its tag and the version of the package have to name the same release. The module and the binary share the names of the settings, and those can differ in another release. For an update, change the tag, the version and the hash together.

The package installs only the binary. The running instance serves the [license notices](#license-notices), and the archive holds them too.

## Container

Adunata publishes its image to `ghcr.io/kammerchor-wernigerode/adunata` for `linux/amd64` and `linux/arm64`. The container runtime pulls the image for its host. Pulling needs no sign-in. The image has these tags:

|Tag|Image|Suits you if|
|-|-|-|
|`<version>`, such as `2027.0.1`|The release of that version. This tag never moves.|You want to choose every update yourself.|
|`<year>.<minor>`, such as `2027.0`|The highest release of that minor version without a pre-release part|You want each patch release, which needs no action, and no minor release.|
|`latest`|The highest release without a pre-release part|You also want minor releases, which may need an action.|
|`nightly`|The newest commit on `main` that passed every check. It changes with every merge, including database migrations.|You run a test instance. It does not suit production.|
|`sha-<commit>`|The commit on `main` with that full hash|You want to test one commit.|

The tag of a minor version gets no more fixes once a newer minor version is out, because [only the newest one gets them](#what-a-version-promises). Then read "Before you update" in the release notes and change the tag to the newer minor version.

OCI annotations of the image name its source, the commit in `org.opencontainers.image.revision`, the license and, for a release, the version in `org.opencontainers.image.version`. `docker buildx imagetools inspect --raw <image>` shows them.

Each image has a signed attestation that proves which workflow published it. The attestation belongs to the image of one architecture and not to a tag. To verify it, set up the [GitHub CLI](#github-cli). Read the digest for your architecture first, here for `amd64`, and verify that digest:

```sh
image=ghcr.io/kammerchor-wernigerode/adunata
digest=$(docker buildx imagetools inspect --format '{{range .Manifest.Manifests}}{{if eq .Platform.Architecture "amd64"}}{{.Digest}}{{end}}{{end}}' "$image:latest")
gh attestation verify "oci://$image@$digest" \
  --repo kammerchor-wernigerode/adunata \
  --signer-workflow kammerchor-wernigerode/adunata/.github/workflows/publish.yaml \
  --source-ref refs/heads/main \
  && echo "$image@$digest"
```

This verification needs a sign-in to GitHub. Without one, fetch the attestations of the digest from the public API of GitHub and pass them to the GitHub CLI in a file:

```sh
image=ghcr.io/kammerchor-wernigerode/adunata
digest=$(docker buildx imagetools inspect --format '{{range .Manifest.Manifests}}{{if eq .Platform.Architecture "amd64"}}{{.Digest}}{{end}}{{end}}' "$image:latest")
curl --fail --silent --show-error --location \
  --header "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/kammerchor-wernigerode/adunata/attestations/$digest" \
  | jq --compact-output '.attestations[].bundle' > image-attestations.jsonl
gh attestation verify "oci://$image@$digest" \
  --bundle image-attestations.jsonl \
  --repo kammerchor-wernigerode/adunata \
  --signer-workflow kammerchor-wernigerode/adunata/.github/workflows/publish.yaml \
  --source-ref refs/heads/main \
  && echo "$image@$digest"
```

[GitHub CLI](#github-cli) says why the options and the header stay. The file can also come from another machine, as [Release binary](#release-binary) describes.

In both cases the last line prints the image with its digest only if the verification succeeds. Continue only then and run the image by that digest, because a tag can move to another image. The commit in the attestation can be newer than the commit of the image, which `org.opencontainers.image.revision` names.

The image listens on port 8080 and runs as an unprivileged user. It sets `ADNT_HTTP_LISTEN_ADDRESS` to `0.0.0.0:8080`, which wins over `listen-address` in a configuration file, so change the port with that variable. A Compose file with PostgreSQL could look like this:

```yaml
services:
  adunata:
    image: ghcr.io/kammerchor-wernigerode/adunata:latest
    restart: unless-stopped
    ports:
      - "127.0.0.1:8080:8080"
    environment:
      ADNT_HTTP_PUBLIC_URL: https://adunata.example.org
      ADNT_DATABASE_URL: postgres://adunata@postgres/adunata
      ADNT_DATABASE_PASSWORD_FILE: /run/secrets/database-password
      ADNT_SMTP_HOST: mail.example.org
      ADNT_MAIL_SENDER: Adunata <adunata@example.org>
      ADNT_LOCALIZATION_TIME_ZONE: Europe/Berlin
    healthcheck:
      test: ["CMD", "adunata", "healthcheck"]
      start_period: 60s
    secrets:
      - database-password
    depends_on:
      - postgres

  postgres:
    image: postgres:17
    restart: unless-stopped
    environment:
      POSTGRES_USER: adunata
      POSTGRES_DB: adunata
      POSTGRES_PASSWORD_FILE: /run/secrets/database-password
    secrets:
      - database-password
    volumes:
      - postgres:/var/lib/postgresql/data

secrets:
  database-password:
    file: ./database-password

volumes:
  postgres:
```

The reverse proxy on the host reaches Adunata through the published port. A proxy that runs as a container in the same Compose file reaches it at `adunata:8080` and needs no published port of Adunata.

With `restart: unless-stopped` Docker starts both containers again after a restart of the host or of the Docker daemon, unless you stopped them. It also restarts a container that exits. For Adunata that includes an exit with status 65 or 78, because Docker cannot leave out single statuses. [Podman with systemd](#podman-with-systemd) can. Read the log if the container keeps restarting.

The image declares no healthcheck, so the example adds one that runs [`adunata healthcheck`](#check-readiness). With Podman, pass `--health-cmd '["adunata","healthcheck"]'` to `podman run` or use the example under [Podman with systemd](#podman-with-systemd). Both use the exec form, because the image has no shell to run a command given as a string. The start period covers the database migrations at start. Pick interval and start period with care, because some tools act on the result. Traefik routes only to healthy containers, and Docker Swarm replaces unhealthy ones. A healthcheck runs without the arguments of the main command, so a container that passes `--config` needs `ADNT_CONFIG_FILE` instead for the healthcheck to find the file.

For a database on another host with an authority of your own, mount the file of the authority read-only and name it in `sslrootcert`:

```yaml
services:
  adunata:
    environment:
      ADNT_DATABASE_URL: postgres://adunata@db.example.org/adunata?sslmode=verify-full&sslrootcert=/etc/adunata/database-ca.crt
    volumes:
      - ./database-ca.crt:/etc/adunata/database-ca.crt:ro
```

The image carries the license text of Adunata as `LICENSE` and the license notices in `/share/licenses`. Next to the notices of the binary the directory holds, for each system package in the image such as glibc and the CA bundle, the license texts and the source the package was built from. The directory also holds the [SBOM](#sbom) of the image. The image has no shell, so copy the directory out of it:

```sh
docker create --name adunata-licenses ghcr.io/kammerchor-wernigerode/adunata:latest
docker cp adunata-licenses:/share/licenses ./licenses
docker rm adunata-licenses
```

### Podman with systemd

Podman can run the container as a systemd service from a [Quadlet](https://docs.podman.io/en/latest/markdown/podman-systemd.unit.5.html) file. The example needs Podman 5.0 or newer and runs as root. It consists of a network, PostgreSQL and Adunata.

Write the network to `/etc/containers/systemd/adunata.network`:

```ini
[Network]
NetworkName=adunata
```

Write PostgreSQL to `/etc/containers/systemd/adunata-postgres.container`:

```ini
[Unit]
Description=PostgreSQL for Adunata

[Container]
ContainerName=adunata-postgres
Image=docker.io/library/postgres:17
Network=adunata.network
Volume=adunata-postgres:/var/lib/postgresql/data
Secret=adunata-database-password
Environment=POSTGRES_USER=adunata
Environment=POSTGRES_DB=adunata
Environment=POSTGRES_PASSWORD_FILE=/run/secrets/adunata-database-password
Notify=healthy
HealthCmd=pg_isready --username=adunata --host=127.0.0.1
HealthInterval=10m
HealthStartupCmd=pg_isready --username=adunata --host=127.0.0.1
HealthStartupInterval=5s

[Service]
Restart=always
RestartSec=5
TimeoutStartSec=30min

[Install]
WantedBy=multi-user.target
```

Write Adunata to `/etc/containers/systemd/adunata.container`:

```ini
[Unit]
Description=Adunata
Wants=adunata-postgres.service
After=adunata-postgres.service

[Container]
ContainerName=adunata
Image=ghcr.io/kammerchor-wernigerode/adunata:latest
Network=adunata.network
PublishPort=127.0.0.1:8080:8080
EnvironmentFile=/etc/adunata/adunata.env
Secret=adunata-database-password
DropCapability=all
NoNewPrivileges=true
Notify=healthy
HealthCmd=["adunata","healthcheck"]
HealthInterval=10m
HealthStartupCmd=["adunata","healthcheck"]
HealthStartupInterval=5s

[Service]
Restart=on-failure
RestartSec=5
RestartPreventExitStatus=65 78
TimeoutStartSec=30min

[Install]
WantedBy=multi-user.target
```

Write the settings to `/etc/adunata/adunata.env` with mode `0600`. Podman takes everything after the first `=` as the value, so write no quotes around it:

```sh
ADNT_HTTP_PUBLIC_URL=https://adunata.example.org
ADNT_DATABASE_URL=postgres://adunata@adunata-postgres/adunata
ADNT_DATABASE_PASSWORD_FILE=/run/secrets/adunata-database-password
ADNT_SMTP_HOST=mail.example.org
ADNT_MAIL_SENDER=Adunata <adunata@example.org>
ADNT_LOCALIZATION_TIME_ZONE=Europe/Berlin
```

Create the password of the database as a secret and start the services:

```sh
openssl rand -hex 32 | tr -d '\n' | podman secret create adunata-database-password -
systemctl daemon-reload
systemctl start adunata
```

The section `[Install]` starts both services at boot, so they need no `systemctl enable`.

With `Notify=healthy` systemd counts the service as started once `adunata healthcheck` succeeds. A unit with `After=adunata.service` therefore waits until Adunata can serve requests. The start has a limit of its own in `TimeoutStartSec`, because it includes the pull of the image, the migrations and the first healthcheck. 30 minutes are enough for a slow device. When the limit ends, systemd stops the container and starts it again. Podman runs each healthcheck as a transient systemd unit that writes to the journal. The example therefore checks every 5 seconds only during the start and every 10 minutes afterwards.

systemd restarts Adunata five seconds after a failure, but not after status 65 or 78, see [Commands](#commands). `journalctl -u adunata` shows the log.

On an ARM server with few users, Adunata, nginx and the healthchecks together need about 41 MiB of memory at most. PostgreSQL needs its own memory on top.

#### Run a command with Podman

While the service runs, run a command in its container:

```sh
podman exec adunata adunata config --list
```

While the service is down, a second container with the same settings and secrets runs the command. This block removes the value of `retention.comment-days` and then starts the service:

```sh
podman run --rm --network=adunata --env-file=/etc/adunata/adunata.env \
  --secret=adunata-database-password --cap-drop=all --security-opt=no-new-privileges \
  ghcr.io/kammerchor-wernigerode/adunata:latest adunata config --unset retention.comment-days
systemctl start adunata
```

Both blocks take other commands too, such as `grant-organizer organizer@example.org Ada Lovelace` in place of `config` and its arguments. Name the same image as in `adunata.container`. If you change the network, the secrets or the volumes there, change them in the second block too.

#### Update with Podman

Read [Updates](#updates) first. With the tag of a full version, or to move to another minor version, change `Image` in `adunata.container` to the newer release and run `systemctl daemon-reload`. Then pull the image that `Image` names and restart the service, here for the tag `latest`:

```sh
podman pull ghcr.io/kammerchor-wernigerode/adunata:latest
systemctl restart adunata
```

The restart alone pulls no newer image under the same tag.

`podman auto-update` can do this by itself. Set `Image` to the tag of a minor version, such as `2027.0`, because its patch releases need no action from you. Add the line `AutoUpdate=registry` below `Image`. Then run `systemctl daemon-reload`, restart Adunata and turn on the timer, which looks for a new image once a day:

```sh
systemctl enable --now podman-auto-update.timer
```

If the new image does not start, Podman returns to the previous one. `Notify=healthy` makes this work, because Podman otherwise does not notice that Adunata failed to become ready. The next run of the timer tries the new image again, so Adunata is down on each run until a working image is out. An image that exits costs a few seconds. An image that runs but never becomes ready costs the whole time in `TimeoutStartSec`, so lower that value to a few minutes if your host pulls and starts the image faster. The return needs the image that Podman already holds, so do not set `Pull=newer`. With it, the restart pulls the new image again and the return fails. If you want `Pull=newer`, turn the return off with `podman auto-update --rollback=false`.

## Release binary

Each release publishes `adunata-x86_64-linux.tar.gz` and `adunata-aarch64-linux.tar.gz` together with `SHA256SUMS` and the [SBOM](#sbom) of each archive, `adunata-x86_64-linux.cdx.json` and `adunata-aarch64-linux.cdx.json`. `SHA256SUMS` holds the SHA-256 checksums of the archives and the SBOMs. Each archive holds a binary for Linux distributions with systemd, glibc 2.34 or newer and libgcc_s, an example unit, an example environment file, the license notices `licenses.txt` and `licenses-rust.html` and its SBOM `sbom.cdx.json`. On a distribution based on musl, such as Alpine, use the container instead.

Download the archive for your architecture and `SHA256SUMS` into one directory and check the archive:

```sh
sha256sum --check --ignore-missing SHA256SUMS
```

Continue only if it reports `OK` for the archive.

The checksum shows that the download is complete. The next checks need the [GitHub CLI](#github-cli). First verify the signed attestation of the archive, which proves which workflow published it:

```sh
gh attestation verify adunata-x86_64-linux.tar.gz \
  --repo kammerchor-wernigerode/adunata \
  --signer-workflow kammerchor-wernigerode/adunata/.github/workflows/publish.yaml \
  --source-ref refs/heads/main
```

This verification needs a sign-in to GitHub. Without one, fetch the attestations of the archive from the public API of GitHub and pass them to the GitHub CLI in a file:

```sh
archive=adunata-x86_64-linux.tar.gz
digest=sha256:$(sha256sum "$archive" | cut -d ' ' -f 1)
curl --fail --silent --show-error --location \
  --header "X-GitHub-Api-Version: 2022-11-28" \
  "https://api.github.com/repos/kammerchor-wernigerode/adunata/attestations/$digest" \
  | jq --compact-output '.attestations[].bundle' > archive-attestations.jsonl
gh attestation verify "$archive" \
  --bundle archive-attestations.jsonl \
  --repo kammerchor-wernigerode/adunata \
  --signer-workflow kammerchor-wernigerode/adunata/.github/workflows/publish.yaml \
  --source-ref refs/heads/main
```

[GitHub CLI](#github-cli) says why the options and the header stay.

`--bundle` also takes a file from another machine where someone is signed in. Download the same archive there and run `gh attestation download adunata-x86_64-linux.tar.gz --repo kammerchor-wernigerode/adunata`. For the [image](#container), pass `oci://` with its name and digest instead of the archive. The command names the file after the digest, `sha256:<hash>.jsonl`, or `sha256-<hash>.jsonl` on Windows. Copy it to your host, with `scp` as `./sha256:<hash>.jsonl`, because `scp` otherwise takes `sha256` for the name of a host. Then pass it to `--bundle` in place of the file that `curl` and `jq` write.

With a sign-in, then verify the release and the archive against it. Replace `<version>` with the version of the release:

```sh
gh release verify "v<version>" --repo kammerchor-wernigerode/adunata
gh release verify-asset "v<version>" adunata-x86_64-linux.tar.gz --repo kammerchor-wernigerode/adunata
```

`gh release verify` proves that GitHub published and locked the release with this tag and the files it lists. `gh release verify-asset` proves that the downloaded archive is the one of that release. Neither covers the image, which has a check of its own under [Container](#container).

Without a sign-in, skip these two checks. You have then proven that the archive matches `SHA256SUMS` and that the workflow `publish` on `main` of this repository published it. It stays unproven that the archive belongs to the release with this tag and that GitHub locked that release. An archive of another version would pass too, and so would one of a commit on `main` that was never released, because the same workflow attests both.

Continue only if the checksum and the attestation verification succeed, and the two release checks too if you ran them. Then unpack and install the archive, here for `x86_64`:

```sh
tar --extract --gzip --file adunata-x86_64-linux.tar.gz
install -D -m 0755 adunata /usr/local/bin/adunata
install -D -m 0644 adunata.service /etc/systemd/system/adunata.service
install -D -m 0600 adunata.env.example /etc/adunata/adunata.env
install -m 0600 /dev/null /etc/adunata/database-password
install -m 0600 /dev/null /etc/adunata/smtp-password
```

Edit `/etc/adunata/adunata.env` and write the two passwords into their files. Leave a file empty if no password is needed.

Create the database user and a database that belongs to it. Run these commands on the host of PostgreSQL. `createuser` asks for the password of the new user, which is the one in `/etc/adunata/database-password`:

```sh
sudo -u postgres createuser --pwprompt adunata
sudo -u postgres createdb --owner=adunata adunata
```

Then start the service:

```sh
systemctl daemon-reload
systemctl enable --now adunata
```

The example unit restarts the service five seconds after a failure, but not after status 65 or 78, see [Commands](#commands). To change that policy, run `systemctl edit adunata`, clear the list with an empty assignment and set another one, for example to restart after 65 too:

```ini
[Service]
RestartPreventExitStatus=
RestartPreventExitStatus=78
```

## Reverse proxy

Adunata serves plain HTTP. A reverse proxy with HTTPS in front of it is recommended but not required. These tasks are left to the proxy, because Adunata does none of them:

- HTTPS with its certificate
- the redirect from HTTP to HTTPS
- the header `Strict-Transport-Security`
- compression of the responses
- an access log
- limits for slow and idle connections
- a [rate limit](#rate-limit) for each network address

This is a complete `Caddyfile` for [Caddy](https://caddyserver.com/) on the same host:

```
adunata.example.org {
  header Strict-Transport-Security "max-age=31536000"
  reverse_proxy 127.0.0.1:8080
}
```

Caddy gets the certificate and redirects HTTP to HTTPS by itself. For compression and an access log, add the directives `encode` and `log`. For the certificate and for the clients, the ports 80 and 443 have to be reachable from outside. On NixOS, enable `services.caddy`, put the two inner lines into `services.caddy.virtualHosts."adunata.example.org".extraConfig` and open the firewall with `networking.firewall.allowedTCPPorts = [ 80 443 ];`.

Adunata does not set `Strict-Transport-Security`, so the example does. With its value, a browser that has opened the instance refuses plain HTTP for this host for a year.

### nginx

nginx gets no certificate and does not redirect HTTP to HTTPS by itself. This example for nginx on the same host does both parts with two servers. nginx writes an access log by default. For compression, set `gzip on` and name the types of scripts and styles in `gzip_types`, because nginx otherwise compresses HTML only. Put it into a file that nginx includes in its `http` block, such as `/etc/nginx/conf.d/adunata.conf`, and set the paths of your certificate and its key:

```nginx
server {
  listen 80;
  listen [::]:80;
  server_name adunata.example.org;
  return 301 https://$host$request_uri;
}

server {
  listen 443 ssl;
  listen [::]:443 ssl;
  server_name adunata.example.org;
  ssl_certificate /etc/ssl/adunata/fullchain.pem;
  ssl_certificate_key /etc/ssl/adunata/privkey.pem;
  add_header Strict-Transport-Security "max-age=31536000" always;

  location / {
    proxy_pass http://127.0.0.1:8080;
  }
}
```

On NixOS, this module does the same and gets the certificate from Let's Encrypt. Replace the mail address, which Let's Encrypt uses to contact you:

```nix
{
  networking.firewall.allowedTCPPorts = [
    80
    443
  ];
  security.acme = {
    acceptTerms = true;
    defaults.email = "admin@example.org";
  };
  services.nginx = {
    enable = true;
    virtualHosts."adunata.example.org" = {
      enableACME = true;
      forceSSL = true;
      extraConfig = ''
        add_header Strict-Transport-Security "max-age=31536000" always;
      '';
      locations."/".proxyPass = "http://127.0.0.1:8080";
    };
  };
}
```

### Rate limit

Adunata sends at most three sign-in links per hour to one organizer. It does not limit how many requests come from one network address. A limit in the proxy is optional. It keeps one sender from causing load with many requests. It also slows down a sender who tries to find out which addresses belong to organizers or members, because the time that an answer takes can differ between them and other addresses. The limit counts each address, so it does not hold back a sender who keeps changing the IPv6 address.

For the plain configuration of nginx, put this line above the two servers of the [example](#nginx):

```nginx
limit_req_zone $binary_remote_addr zone=adunata_sign_in:1m rate=1r/m;
```

Then put this block into the server with HTTPS, next to `location /`:

```nginx
location = /api/sign-in-requests {
  limit_req zone=adunata_sign_in burst=19 nodelay;
  limit_req_status 429;
  proxy_pass http://127.0.0.1:8080;
}
```

Each network address can then send 20 requests at once and one more per minute. nginx answers any further request with status 429 and does not pass it on. The sign-in page then says "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", in place of the usual confirmation. People behind one internet connection often share a network address, so choose a limit that fits all of them.

The NixOS module of nginx takes the line in `services.nginx.commonHttpConfig`. The location `"= /api/sign-in-requests"` of the virtual host takes the address in `proxyPass` and the two lines with `limit_req` in `extraConfig`.

Caddy needs an additional module for such a limit, so its standard build cannot set one.

### Without a reverse proxy

Without a proxy, browsers connect to Adunata itself. By default it accepts only connections from its own host, so open it for other hosts. Nothing then limits slow and idle connections, so one client can hold so many of them that others get no answer.

|Way to install|Change|
|-|-|
|[NixOS](#nixos)|Set `services.adunata.http.listenAddress` to `[::]:8080` and add 8080 to `networking.firewall.allowedTCPPorts`.|
|[Container](#container)|Publish the port as `8080:8080` in place of `127.0.0.1:8080:8080`.|
|[Podman with systemd](#podman-with-systemd)|Set `PublishPort=8080:8080`.|
|[Release binary](#release-binary)|Set `ADNT_HTTP_LISTEN_ADDRESS` to `[::]:8080` and open port 8080 in the firewall of the host.|

The address `[::]:8080` accepts IPv6 and, with the default of Linux, IPv4 too. On a host without IPv6 use `0.0.0.0:8080`.

Docker lets connections to a published port pass before the rules of a firewall such as ufw apply. Podman can do the same when it runs as root. To open the port on one address of the host only, name it, such as `192.168.1.10:8080:8080`.

The service on NixOS and the example unit run without the privilege to listen on a port below 1024. The image listens on 8080. So the public URL holds the port, such as `http://adunata.example.org:8080`. A container runtime can publish port 80 with `80:8080`. The public URL then needs no port.

### HTTP instead of HTTPS

The public URL may start with `http://`, for example in a closed network. This follows from it:

- Whoever is on the way between browser and Adunata can read and change the pages. That person can also use the personal links of members and the session of an organizer.
- Every other web application on the same host name gets the session cookie of an organizer, whatever its port. Whoever runs one can take over the session, so give Adunata a host name of its own.
- A page on another host under the same parent domain can set a cookie of the same name. The organizer then cannot use the session until that cookie is gone.
- A browser can show a warning before it opens a public address over HTTP.
- The buttons that copy text do not work, except on `localhost`, because browsers offer the clipboard only over HTTPS.

With HTTP and with HTTPS, `ADNT_HTTP_PUBLIC_URL` has to be the address that people open in the browser, with the same scheme, host and port. At any other address Adunata refuses every change, so sign-in fails and members cannot save their answers.

Let all organizers sign out before you move an instance to HTTPS. A session that somebody read over HTTP otherwise stays valid until it expires, up to 14 days after the sign-in. A personal link that somebody read stays valid too, until a new mail replaces it or an organizer revokes it. Links in mails that are already out keep the old address.

### Headers of the entry page

Adunata sets a `Content-Security-Policy` on every response. The policy of its entry page changes with each response. Adunata serves this page at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers. If the proxy replaces the policy there or adds one that restricts `style-src-elem`, `style-src` or `default-src`, the page behind an open dialog scrolls, as [ADR 0027](../decisions/0027-nonce-for-style-elements-of-the-client.md) describes.

## First organizer

Set `ADNT_BOOTSTRAP_ORGANIZER_MAIL` with both names, as the [configuration reference](configuration.md) describes. On NixOS set `organizerMail`, `organizerFirstName` and `organizerLastName` in `services.adunata.bootstrap`. When Adunata starts and finds no active organizer, it creates this member with the organizer role. The organizer then opens the instance, enters the address and signs in with the link from the mail. Once an organizer exists, Adunata creates no member from the settings. It still checks the mail address and the names at every start while the mail address is set, so a value that is too long or a name with a control character stops the start even then.

## Commands

The binary runs the server with `adunata serve`, which the image, the example unit and the NixOS module call. `adunata --help` lists every command and `adunata help <command>` explains one. `serve`, `grant-organizer` and `config` exit with a status from `sysexits.h` for the failures that a supervisor handles differently. The log names the cause.

|Status|Meaning|
|-|-|
|0|The command succeeded.|
|1|Any other failure, such as a wrong database password, a missing privilege in the database or a listen address in use. For `config`, a setting that it cannot change counts as well.|
|2|The arguments are wrong. For `config`, an unknown setting and a value that the setting refuses count as well.|
|65|The data in the database does not fit this release, such as a schema that a newer release migrated and that no longer supports this one, or a migration that fails on the data. An invalid value of a [setting in the database](configuration.md#settings-in-the-database) counts as well, unless the environment or the configuration file sets that setting. For a command other than `serve`, a schema that is behind the release counts as well.|
|75|The connection to the database failed for a reason that may pass, such as a database that does not answer yet or that shuts down. A socket path that does not exist counts as well, because Adunata cannot tell it from a socket that does not exist yet. For `serve`, a commit of the migrations that the database did not confirm counts as well, whatever the cause, see [Updates](#updates).|
|78|The configuration is invalid.|

### Find the cause of status 65

Status 65 has two causes that need different actions. Either the schema of the database does not fit the release or a [setting in the database](configuration.md#settings-in-the-database) has an invalid value. A script can tell them apart with `adunata config http.public-url`. This command checks the schema and then reads a setting that the database cannot hold, so an invalid value there does not matter. It needs the release, the settings and the passwords of the service.

In a container and with the release binary, put `config http.public-url` in place of `config --unset retention.comment-days` in the block for your way of installing under [Change a setting while the server is down](#change-a-setting-while-the-server-is-down) or [Run a command with Podman](#run-a-command-with-podman). Leave out the line that starts the service. The block then ends with the status of the check.

On NixOS, run this block as root while the service is down. The unit runs the check once in place of the server, and the block prints its status:

```sh
binary=$(systemctl cat adunata | sed -n 's/^ExecStart=\(.*\) serve.*/\1/p' | tail -n 1)
mkdir -p /run/systemd/system/adunata.service.d
printf '[Service]\nType=oneshot\nRestart=no\nExecStart=\nExecStart=%s config http.public-url\n' "$binary" > /run/systemd/system/adunata.service.d/zz-check.conf
systemctl daemon-reload
before=$(systemctl show --property=ExecMainStartTimestampMonotonic --value adunata)
systemctl restart adunata || true
started=$(systemctl show --property=ExecMainStartTimestampMonotonic --value adunata)
if [ "$started" = 0 ] || [ "$started" = "$before" ]; then
  echo "The check did not run, see systemctl status adunata" >&2
else
  systemctl show --property=ExecMainStatus --value adunata
fi
rm /run/systemd/system/adunata.service.d/zz-check.conf
systemctl daemon-reload
```

The status tells what to do:

|Status of the check|Cause|Action|
|-|-|-|
|0|The schema fits. A setting has an invalid value, which the log of `serve` names.|Remove the value with `adunata config --unset <setting>` and start the service.|
|65|The schema does not fit the release. The log of `serve` names the reason.|If a migration failed, start the release that ran before, because the database is unchanged. If a newer release has migrated the database, start that release again, see [Return to an older release](#return-to-an-older-release). [Updates](#updates) describes the case that a migration has changed before the first stable release.|
|Any other|The check could not read the schema.|Follow the table above and run the check again.|

Do not let a script delete or recreate the database after status 65 alone. A single invalid setting causes that status too, and the script would delete all data because of it.

### Recover organizer access

An operator who lost access to every organizer mailbox makes another member an organizer with `adunata grant-organizer`. The command connects to the database and makes the member with that address an active organizer. It creates the member with both names if no member has the address. It needs a database that holds every migration of its release, because only `serve` migrates the database. The server of the same release or of a newer one must therefore have started against it. If a newer one has, the database must still [support the release](#return-to-an-older-release) of the command. Otherwise the command changes nothing and exits with status 65.

The command needs the settings and the passwords of the service. The calls below pass them for each way of installing. Replace the address and both names. Put a name with a space or an apostrophe in double quotes, such as `"O'Brien"`. If the service names its [configuration file](configuration.md#configuration-file) with `--config`, add the same option to the command. For Podman with systemd, use the blocks under [Run a command with Podman](#run-a-command-with-podman).

On NixOS, run this block in Bash as root while the service runs. It takes the settings, the passwords and the configuration file from the running service. If the service is down, use [the block that works without it](#change-a-setting-while-the-server-is-down).

```sh
pid=$(systemctl show --property=MainPID --value adunata)
binary=$(readlink "/proc/$pid/exe")
runuser=$(type -P runuser)
mapfile -d '' -t settings < "/proc/$pid/environ"
(export "${settings[@]}"; "$runuser" --user adunata -- "$binary" grant-organizer organizer@example.org Ada Lovelace)
```

In a container, run this command in the directory of the Compose file while the service runs:

```sh
docker compose exec adunata adunata grant-organizer organizer@example.org Ada Lovelace
```

If the service is down, start a second container of the same service for the command:

```sh
docker compose run --rm adunata adunata grant-organizer organizer@example.org Ada Lovelace
```

With the release binary, run this command as root. It works while the service runs and while it is down:

```sh
systemd-run --quiet --pipe --wait --collect --unit=adunata-command \
  --property=DynamicUser=yes --property=User=adunata \
  --property=EnvironmentFile=/etc/adunata/adunata.env \
  --property=LoadCredential=database-password:/etc/adunata/database-password \
  --property=LoadCredential=smtp-password:/etc/adunata/smtp-password \
  --setenv=ADNT_DATABASE_PASSWORD_FILE=/run/credentials/adunata-command.service/database-password \
  --setenv=ADNT_SMTP_PASSWORD_FILE=/run/credentials/adunata-command.service/smtp-password \
  /usr/local/bin/adunata grant-organizer organizer@example.org Ada Lovelace
```

It starts a unit of its own with the settings and passwords of the example unit. It does not see changes from `systemctl edit`. Add a variable from there as another `--setenv=<name>=<value>` before the path of the binary. Repeat any other line that the command needs, such as `LoadCredential=`, with `--property=`. Where a variable holds `%d`, write `/run/credentials/adunata-command.service` instead. systemd replaces variables in the arguments of the command, so write a `$` in a name or a value as `$$` and put the argument in single quotes. The paths under `/run/credentials/` hold the name of the unit, so change them too if you change `--unit`.

### Read and change settings

`adunata config` shows the settings and changes those that can live in the database while the server runs. The [configuration reference](configuration.md#settings-in-the-database) lists these settings and the arguments of the command. Like [`grant-organizer`](#recover-organizer-access) the command needs the settings of the service and a database that fits its release. With other settings it shows other values and misses the settings that the service locks. For Podman with systemd, use the blocks under [Run a command with Podman](#run-a-command-with-podman). The calls below print every setting. To change one, put for example `config ensemble.name "Vocal Ensemble"` in place of `config --list`.

On NixOS, run this block in Bash as root while the service runs:

```sh
pid=$(systemctl show --property=MainPID --value adunata)
binary=$(readlink "/proc/$pid/exe")
runuser=$(type -P runuser)
mapfile -d '' -t settings < "/proc/$pid/environ"
(export "${settings[@]}"; "$runuser" --user adunata -- "$binary" config --list)
```

In a container, run this command in the directory of the Compose file while the service runs:

```sh
docker compose exec adunata adunata config --list
```

With the release binary, run this command as root:

```sh
systemd-run --quiet --pipe --wait --collect --unit=adunata-command \
  --property=DynamicUser=yes --property=User=adunata \
  --property=EnvironmentFile=/etc/adunata/adunata.env \
  --property=LoadCredential=database-password:/etc/adunata/database-password \
  --property=LoadCredential=smtp-password:/etc/adunata/smtp-password \
  --setenv=ADNT_DATABASE_PASSWORD_FILE=/run/credentials/adunata-command.service/database-password \
  --setenv=ADNT_SMTP_PASSWORD_FILE=/run/credentials/adunata-command.service/smtp-password \
  /usr/local/bin/adunata config --list
```

The command prints the values to standard output. Its log goes to standard error, so a script reads only the values.

#### Change a setting while the server is down

An invalid value in the database stops the start with status 65, unless the environment or the configuration file sets that setting. The blocks for NixOS that read `/proc` and the calls with `docker compose exec` need a running service. The calls below work without one, on NixOS too. They remove the value of `retention.comment-days`. Podman with systemd has [a block of its own](#run-a-command-with-podman).

In a container, start a second container of the same service for the command and then the service:

```sh
docker compose run --rm adunata adunata config --unset retention.comment-days
docker compose up --detach
```

With the release binary, run the command as root and then start the service:

```sh
systemd-run --quiet --pipe --wait --collect --unit=adunata-command \
  --property=DynamicUser=yes --property=User=adunata \
  --property=EnvironmentFile=/etc/adunata/adunata.env \
  --property=LoadCredential=database-password:/etc/adunata/database-password \
  --property=LoadCredential=smtp-password:/etc/adunata/smtp-password \
  --setenv=ADNT_DATABASE_PASSWORD_FILE=/run/credentials/adunata-command.service/database-password \
  --setenv=ADNT_SMTP_PASSWORD_FILE=/run/credentials/adunata-command.service/smtp-password \
  /usr/local/bin/adunata config --unset retention.comment-days
systemctl restart adunata
```

On NixOS, let the unit run the command once before it starts the server. The command then gets the settings, the passwords and the configuration file of the unit. Run this block as root. It also starts the service:

```sh
binary=$(systemctl cat adunata | sed -n 's/^ExecStart=\(.*\) serve.*/\1/p' | tail -n 1)
mkdir -p /run/systemd/system/adunata.service.d
printf '[Service]\nExecStartPre=%s\n' "$binary config --unset retention.comment-days" > /run/systemd/system/adunata.service.d/repair.conf
systemctl daemon-reload
systemctl restart adunata
rm /run/systemd/system/adunata.service.d/repair.conf
systemctl daemon-reload
```

The output of the command goes to the log, which `journalctl -u adunata` shows. The block takes other commands too. Put `grant-organizer organizer@example.org Ada Lovelace` in place of `config --unset retention.comment-days` to make a member an organizer, or `config --list` to print the settings. Put a name or a value of several words in single quotes. Bash and systemd both read this line, so the block takes no name and no value that contains a quote, `$`, `%`, `!`, a backtick or a backslash. For such a name or value, start the service first, with the block above if a setting stops it, and then use the block for [`grant-organizer`](#recover-organizer-access) or [`config`](#read-and-change-settings) on the running service.

### Check readiness

`adunata healthcheck` asks the instance on `ADNT_HTTP_LISTEN_ADDRESS` for its [health](#health). It asks the loopback address of the same family when the instance listens on every interface, such as `0.0.0.0` or `::`. It exits with 0 when the instance is ready. It exits with 1 when the instance is not ready, cannot be reached, sends no answer within ten seconds or when the configuration is invalid. On failure it writes one line with the cause and never a setting value. A [variable that Adunata does not read](configuration.md#configuration-file) adds its warning, as in every command. It reads the same settings as the server and is meant as the healthcheck of a [container](#container).

### Local mode

`adunata serve --local` is meant for a debug run on your own machine, not for an instance that others use. It starts only when `ADNT_HTTP_PUBLIC_URL` is on `localhost` and `ADNT_HTTP_LISTEN_ADDRESS` is a loopback address such as the default `127.0.0.1:8080`, and exits with status 78 otherwise. If the instance has no active organizer, it creates the first organizer from the bootstrap settings or, without them, `organizer@example.org` named Ada Lovelace. Before it accepts requests it writes a sign-in link for the oldest active organizer to the log, with the message `sign-in link for local mode` and the link in the field `link`. While the mode is on, every sign-in link that Adunata sends by mail also goes to the log, and the limit of links per address does not apply. Anyone who can read the log can therefore sign in as an organizer.

### Mail confinement

`adunata serve --dev` with `ADNT_MAIL_CONFINE=true` and `ADNT_MAIL_CONFINE_TO` set to a mailbox of yours collects the mail of the instance there. Every mail then goes to that mailbox instead of its recipient, including mail that waited in the outbox before the start. The header `X-Original-To` names the original recipient. Subject and content stay as a member would see them. The mailbox therefore receives the personal links of members and the sign-in links of organizers and each of these links works. Anyone who can read the mailbox can therefore act as any member or sign in as any organizer. At start `serve` logs the warning `mail confinement is on`. It exits with status 78 when `confine-to` is missing or no valid mail address.

`serve` without `--dev` refuses to start with status 78 when either setting is present, even `ADNT_MAIL_CONFINE=false`. A configuration with the settings therefore never starts without the option. An instance without the settings sends to its recipients, with or without `--dev`. `--dev` alone changes nothing. It has no guard on the public URL or the listen address and works with or without `--local`. `healthcheck`, `grant-organizer` and `config` accept both settings. Turning confinement off later delivers the mail still waiting in the outbox to its recipients.

## Updates

To learn of a new release, also of one with a security fix, watch the releases of the [repository](https://github.com/kammerchor-wernigerode/adunata) on GitHub. Choose "Watch", then "Custom" and "Releases". GitHub then notifies you of every release, also of a pre-release. The release notes name each known vulnerability that the release fixes. Read them on GitHub and not only in the mail, because the mail about a patch release can go out before they name the vulnerabilities. Between releases, you can [check the SBOM](#sbom) of your version for vulnerabilities that became known after it.

An update keeps the settings and the secrets of the instance and needs no backup. If you want one anyway, follow the guide to [backup and restore](backup.md). Before you update, read "Before you update" in the [release notes](https://github.com/kammerchor-wernigerode/adunata/releases) of each minor release that the update reaches or skips. A patch release needs no such step. An update may skip any number of releases and leaves the same data as one update per release.

### What a version promises

A version has the form `YEAR.MINOR.PATCH`, such as `2027.0.0`. The first part is a year. It rises with the first minor release of a year and promises nothing about compatibility. A release with the patch version 0 is a minor release. It may need an action from you. Its release notes name the action under "Before you update". A patch release needs no action.

A patch release keeps the schema of the database, the settings, the options of the NixOS module, the commands with their exit statuses, the links in mails and what the image, the archive and the host need. It may still add an optional setting, a command or a feature, so it can bring a visible change. A tool that updates by itself and treats a higher minor version as compatible can install a release that needs an action.

A setting is retired in two steps. A minor release first deprecates it. The setting keeps working and the release notes name the release from which it is gone. Only a later minor release removes or renames it. The same holds for an option of the NixOS module, a command and a link in a mail. Adunata refuses to start with a key in the configuration file that it no longer knows and names the key. For a variable that it no longer knows, it logs a warning that names the variable and takes the setting from the [next source](configuration.md#configuration-file), which is the configuration file, the database or the default.

Only the newest minor version gets fixes, also for vulnerabilities. A fix arrives as a patch release. If the project already holds a change that a patch release may not bring, such as a new migration of the database, the fix arrives with the next minor release instead. The [security policy](../../SECURITY.md) says how to report a vulnerability.

With the container, the tag `latest` follows every stable release, also a minor release that needs an action. A release that misses a setting or refuses one of the environment, the configuration file or a secret file stops before it changes the database. The earlier image then starts again. A release has no such check for anything else that it needs, such as a newer PostgreSQL. To read "Before you update" first, run the tag of a minor version, such as `2027.0`, or the tag of a full version. The tag of a minor version follows only its patch releases. The table under [Container](#container) compares the tags.

If you run a commit from `main` and change to a release, that release must contain the commit you run. An older release may lack a migration that `main` has already applied. Adunata then starts only if the database still supports that release, see [Return to an older release](#return-to-an-older-release). With the [release binary on NixOS](#release-binary-on-nixos) you never run a commit from `main`. Otherwise you run one if the flake input has no tag in its URL or if the image has the tag `nightly` or `sha-<commit>`. On NixOS, `flake.lock` names the commit as `rev` of the input `adunata`. A `sha-<commit>` tag names it itself. For `nightly`, read the digest of the image that runs as the guide to [backup and restore](backup.md#database) describes, because the tag moves on. The annotation `org.opencontainers.image.revision` of the image with that digest names the commit, see [Container](#container). Then compare the commit with the tag of the release, here `v<version>`:

```sh
gh api "repos/kammerchor-wernigerode/adunata/compare/<commit>...v<version>" --jq .status
```

The release contains the commit if the command prints `ahead` or `identical`.

The steps depend on how you installed Adunata:

- On NixOS, update the input `adunata` and rebuild the system. If you use the [release binary on NixOS](#release-binary-on-nixos), change the version and the hash in its package first. Run these commands in the directory of your system flake, here for the host `server`:

  ```sh
  nix flake update adunata
  nixos-rebuild switch --flake .#server
  ```

  An input without a tag in its URL follows the newest commit on `main`, which may be newer than the latest release. To select a release, put its tag in the URL, such as `github:kammerchor-wernigerode/adunata/v<version>`. With a tag, change it to the one of the newer release before you run the commands.
- With the container, pull the image and recreate the container. With Compose, run these commands in the directory of the Compose file:

  ```sh
  docker compose pull adunata
  docker compose up --detach adunata
  ```

  With the tag `latest` these commands are enough. With the tag of a minor version, such as `2027.0`, they bring the newest patch release of that minor version. To move to another minor version, first change the tag in `image`. With the tag of a full version, such as `2027.0.1`, first change it to the one of the newer release.

  An update by a tag that moves, such as `latest` or the tag of a minor version, does not verify the image. To run only a verified image, first verify the digest of the newer release as [Container](#container) describes and set `image` in the Compose file to it.

  With [Podman and systemd](#podman-with-systemd), follow [Update with Podman](#update-with-podman).

  Without Compose and systemd, pull the newer image, remove the container and create it again with the same options.
- With the release binary, download the newer archive and its `SHA256SUMS` into an empty directory, because the archives of all releases have the same file names. Verify the archive there as [Release binary](#release-binary) describes, but do not run the commands that install it, because they overwrite the settings and the passwords.

  The commands below replace only the binary and the unit. Every file under `/etc/adunata` stays as it is, and so do the drop-ins that `systemctl edit` writes without `--full`. Changes made in the unit file itself are lost, also those made with `systemctl edit --full`, so move them to a drop-in before you install the new unit.

  Run these commands in the directory of the archive, here for `x86_64`. They unpack it, copy the current binary and unit and show how the two units differ:

  ```sh
  tar --extract --gzip --file adunata-x86_64-linux.tar.gz
  cp /usr/local/bin/adunata adunata.previous
  cp /etc/systemd/system/adunata.service adunata.service.previous
  diff adunata.service.previous adunata.service
  ```

  A difference comes from the newer release or from a change of your own. Also compare `adunata.env.example` with `/etc/adunata/adunata.env` for new settings. Then install the newer release:

  ```sh
  install -D -m 0755 adunata /usr/local/bin/adunata
  install -D -m 0644 adunata.service /etc/systemd/system/adunata.service
  systemctl daemon-reload
  systemctl restart adunata
  ```

  Keep the two copies as long as you may want to return to the older release. To [return to it](#return-to-an-older-release), install the copies under the original names with the same commands.

The commands can end before Adunata is ready, even if it then fails to start. The update has worked once [`GET /api/health`](#health) answers with status 200. Pending migrations can delay that. If the status stays away, read the log with `journalctl -u adunata` or `docker compose logs adunata`.

An update starts the server of the new release first and runs other commands of that release, such as `grant-organizer`, after it. Only `serve` applies pending database migrations, before it accepts requests. It applies all of them or none. If a migration fails or the connection to the database breaks off while the migrations run, Adunata does not start and the database stays as it was before the update. The older release then starts on it again. If the connection breaks off during the commit after the last migration, `serve` logs `the database did not confirm the commit of the migrations` and the database may already be migrated. Start the new release again in this case. It applies the migrations if they are missing. Only one instance migrates at a time. While another one holds the lock for migrations, `serve` logs `waiting for another instance that holds the lock for migrations` and waits. Adunata sets no limit for this wait. If you set `lock_timeout` or `statement_timeout` in PostgreSQL for the database or its user, that limit still ends it and Adunata does not start. A migration may create a schema, so the database user needs the right named at the [top of this guide](#installation). A page that was open during the update keeps the old client, so a person reloads it before saving again.

Before the first stable release, the database schema may change in a way that no migration covers. If a migration that your database already holds has changed, Adunata exits with status 65 and leaves the database as it is. No command converts the data, so the new version then needs an empty database. Until the first stable release, store only data in Adunata that you can lose.

### Return to an older release

An older release starts on a database that a newer release has migrated, unless the database no longer supports it. From the first stable release on, a stable release always supports every release of the previous minor version, whatever its patch version. From `2027.2.1` you can return to `2027.1.0` or `2027.1.3` without a backup. A step to a higher year counts as one minor step, so from `2028.0.0` you can return to `2027.2` if no `2027.3` exists. Adunata promises nothing for releases before the previous minor version, even if one of them starts.

After an update across several minor releases, the return still reaches only the minor version before the new release. The release that ran before such an update starts again only on a backup that it wrote, as the guide to [backup and restore](backup.md#restore) describes.

What people change in the older release stays when you start the newer one again. The older release does not show data that only the newer one knows. Some of that data [does not expire meanwhile](personal-data.md#after-a-return-to-an-older-release).

To return, first take every setting out of the configuration file that the older release does not know. Otherwise it exits with status 78 and names them. Then select the older release in the same way as for an update.

If the older release starts on a newer schema, it logs one warning with the newest version in the database and the newest one that it supports. You can start the newer release again at any time. It applies no migration twice.

If the database no longer supports the older release, that release exits with status 65 and changes nothing. The log names the oldest version that the database supports. Then start the newer release again. If you have a backup that the older release wrote, you can instead [restore](backup.md#restore) it with that release.

A release that supports only versions below 27 does not know which versions the database supports. It exits with status 65 on every newer schema, and its log names the newest version in the database instead.

Status 65 can also mean that the older release refuses the value of a [setting in the database](configuration.md#settings-in-the-database). The log then names the setting. Repair it as [Change a setting while the server is down](#change-a-setting-while-the-server-is-down) describes.

## Health

`GET /api/health` answers with status 200 and `{"status":"ready"}` once Adunata can serve requests. It answers with status 503 and the unavailable dependency otherwise. Inside a container, where no HTTP client is at hand, [`adunata healthcheck`](#check-readiness) asks the endpoint.

## License notices

Every installation serves the license texts and copyright notices of the third-party code in Adunata without authentication. `/licenses.txt` covers the crates of the server and the packages and copied code of the client, and `/licenses-rust.html` covers the Rust standard library. The release archive and the image carry the same files. The image also carries the license text of Adunata and the notices of its system packages, see [Container](#container).

## SBOM

The release archive and the image each carry a list of their third-party components for scanners, an SBOM in CycloneDX as JSON. The archive holds it as `sbom.cdx.json` and a release also offers it as a file next to the archive. The image holds its own as `/share/licenses/sbom.cdx.json`, which the commands under [Container](#container) copy out.

The SBOM lists the crates compiled into the server and the packages of the client. The SBOM of the image also lists its system packages, such as glibc. The SBOM of the archive does not, because the archive uses glibc and libgcc_s of your distribution.

The SBOM leaves out two parts that the [license notices](#license-notices) cover, so a scanner reports nothing about them. One is the Rust standard library in the server, whose version `licenses.txt` names. The other is the code copied from shadcn into the client. The SBOM lists only the installed package `shadcn`, which can have another version than the copied code.

The packages of the client carry no license in the SBOM, so a license scanner reports their license as unknown. [`licenses.txt`](#license-notices) names the license of each package that reaches the browser.

The scope of a client package tells whether it reaches the browser. A package with the scope `required` is part of the client that browsers load. A package with the scope `excluded` is not, for example because only build and test use it. A scanner that ignores the scope, such as `osv-scanner`, reports vulnerabilities of these packages too. The release notes do not name those. To see the scope of a finding, search the SBOM for the `purl` with the name and the version of the package, such as `pkg:npm/lodash@4.17.21`, because the SBOM can list several versions with different scopes. In a `purl`, the `@` at the start of a name is written as `%40`, as in `pkg:npm/%40scope/name@1.2.3`.

To check your version for known vulnerabilities, run a scanner that reads CycloneDX on its SBOM, for example [`osv-scanner`](https://google.github.io/osv-scanner/). It needs a network. Run this command in the directory of the file, here with the SBOM of the archive for `x86_64`:

```sh
osv-scanner scan source --lockfile adunata-x86_64-linux.cdx.json
```

The command exits with status 0 if it finds nothing and with status 1 if it finds a vulnerability. Any other status means that the check failed and says nothing about vulnerabilities. It recognizes the format by the name of the file, so a copy has to keep the ending `.cdx.json`.

Use the SBOM of the version that runs and not the one of the newest release. Where it is depends on how you installed Adunata:

- With the release binary, also [on NixOS](#release-binary-on-nixos), take the file next to the archive in the release of your version or `sbom.cdx.json` from the archive.
- With the container, copy the file out of the container that runs, because a tag can already point to a newer image. The command replaces the file of an earlier check:

    ```sh
    docker compose cp adunata:/share/licenses/sbom.cdx.json .
    ```

    Without Compose, use `docker cp <container>:/share/licenses/sbom.cdx.json .` with the name of your container instead, and with Podman `podman cp adunata:/share/licenses/sbom.cdx.json .`. Then name `sbom.cdx.json` in the command of the scanner.
- The NixOS module builds Adunata from source and installs no SBOM. Take the file from the release whose tag the flake input names. It lists the same crates and client packages, because both builds use the same lock files. An input without a tag may follow a commit that no release holds.

A scan of the host does not replace this check, because it does not see the crates and npm packages inside the binary. In the SBOM of the image, `osv-scanner` skips the system packages, such as glibc. A result without a finding therefore says nothing about them. Their fixes arrive with a release.
