# Design

## Context

See proposal.md for the motivation. These facts shape the steps:

- The archives have the same file name in every release, such as `adunata-x86_64-linux.tar.gz`. An older archive and its `SHA256SUMS` in the same directory still pass the check.
- The flake input in the guide is `github:kammerchor-wernigerode/adunata` without a ref, so it follows `main`. Releases have tags such as `v0.2.0`.
- `main` may hold a migration that the newest release lacks. A release without it exits with status 65 against a database that `main` has migrated.
- The Compose example uses the tag `latest`, while the guide recommends running a verified digest.
- `docs/operating/backup.md`, `docs/maintenance/releases.md` and the table of statuses link to `#updates`. Other links point to `#nixos`, `#container` and `#release-binary`.

## Goals / Non-Goals

**Goals:**

- An operator can update by following the section Updates and the steps it links to.

**Non-Goals:**

- No change to the installation steps, the example unit, the Compose example or `docs/operating/backup.md`.
- No script or command that updates an instance.
- No new rule about backups and no change to what the section says about migrations, the lock, status 65, the return to an older release and the time before the first stable release.

## Decisions

None of these decisions is about the architecture. They shape a guide for operators, so none needs a record and no section of `docs/arc42/` changes.

1. **The steps are a list with one item per way to install, at the start of Updates.** `docs/operating/backup.md` uses the same form. Subheadings named like the ways to install would repeat headings of the page and split the section from the general text after them. The rest of the section follows the list unchanged, except for its first sentence, which the list replaces.
2. **The release binary has its own two `install` lines, for the binary and the unit.** They are the same lines as in the installation. The alternative, a remark to leave out three lines of the installation block, fails as soon as someone copies the whole block. Download and verification are linked and not copied, because they do not differ. The commands are:

    ```sh
    tar --extract --gzip --file adunata-x86_64-linux.tar.gz
    install -D -m 0755 adunata /usr/local/bin/adunata
    install -D -m 0644 adunata.service /etc/systemd/system/adunata.service
    systemctl daemon-reload
    systemctl restart adunata
    ```

3. **The download goes into an empty directory.** Otherwise a download tool may store the new archive under another name, and the check and `tar` then take the old one.
4. **The guide names what the unit replaces.** Drop-ins that `systemctl edit` writes without `--full` stay, because they live in `/etc/systemd/system/adunata.service.d`. Changes made in the unit file itself are lost, also those made with `systemctl edit --full`, so the operator moves them to a drop-in first. The guide says so before the commands, because someone who runs the block as it appears reads a later warning too late.
5. **NixOS uses `nix flake update adunata` and `nixos-rebuild switch --flake .#server`.** The name `server` is the one in the example of the guide. The text says that the input follows `main` and that a tag in its URL, such as `github:kammerchor-wernigerode/adunata/v0.2.0`, selects a release. With a tag, the operator changes the URL before the two commands. An operator whose input followed `main` selects only a release that contains the running commit, because an older one may not start on the migrated database. The example of the installation stays as it is, because the issue asks only for the update.
6. **The container uses `docker compose pull adunata` and `docker compose up --detach adunata`.** Naming the service leaves the image of PostgreSQL alone. With `latest` the two commands are enough. With a version tag or a digest the operator first changes `image`, and the steps link to the verification under Container for the digest. A change from `nightly` or a `sha-<commit>` tag to a release has the same condition as the change from `main` on NixOS. One sentence covers a container without Compose, because its options differ for each operator and no command fits them all.

## Risks / Trade-offs

- [The two `install` lines exist twice in the guide] → They are short, and a copy that is safe to run is worth more here than a single place.
- [No test runs the documented commands] → The builder runs the lines for the release binary once against a scratch directory, as tasks.md says. A permanent test of a guide would cost more than it protects.
