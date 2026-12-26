# Tasks

Run the VM test with `nix build .#vmChecks.nixos --print-build-logs`, as the contributing guide describes.

## 1. Commands from the guide in the VM test

- [ ] 1.1 Let `nix/test.nix` read `docs/operating/installation.md` and add a helper that returns one fenced block by heading and by a piece of its text. Verify that it fails with the text it looked for when no block or more than one matches, by changing that text once.
- [ ] 1.2 Count `docs/operating/installation.md` as code in the job `changes` of `.github/workflows/ci.yaml` and describe it in `docs/maintenance/ci.md`. Verify by running the two `grep` expressions of the job on this path alone, which must give `code=true` and `site=true`, and on `docs/operating/backup.md` alone, which must give `code=false`.

## 2. Release binary

- [ ] 2.1 Add the steps for user and database to "Release binary" before the start of the service, as design.md describes. Create them in the VM test with this block on a PostgreSQL that asks for a password. Verify that the subtest "Install from release binary" reports ready.
- [ ] 2.2 Replace "as the service user with the settings of the service" in every place with the `systemd-run` command for `grant-organizer`, `config --list` and `config --unset`. Say what it does with changes from `systemctl edit`. Verify with a subtest that runs the commands on the running and on the stopped service, including an invalid `retention.comment-days` that stops the start, and that checks the exit status, the printed values and the role in the database.

## 3. NixOS

- [ ] 3.1 Write out complete blocks for `grant-organizer` and `config --list` on the running service. Say how the block for a service that is down takes `grant-organizer` and where its output goes. Verify with a subtest like the one of 2.2 on the machine `nixos`.
- [ ] 3.2 Put the tag of a release into the example, with the reason, the way to the next release and a link to the list of releases. Verify that `grep 'github:kammerchor-wernigerode/adunata"' docs/operating/installation.md` finds nothing.

## 4. Container

- [ ] 4.1 Write out the commands for `grant-organizer` and `config` with `docker compose exec` and `docker compose run --rm`. Add Docker with Compose to the machine `container` and verify the commands with a subtest like the one of 2.2.

## 5. Reverse proxy

- [ ] 5.1 Add the section "Reverse proxy" with the Caddyfile, `Strict-Transport-Security`, the shared limit without a forwarded address and the rule about the `Content-Security-Policy`, which moves there from the first paragraph. Verify with a subtest that runs Caddy with this Caddyfile and checks both headers and the separate limits of two clients.
- [ ] 5.2 Update the row "Reverse proxy" in `docs/arc42/07-deployment-view.md`. Verify that it names `Strict-Transport-Security` and links resolve with `python3 dev/markdown_links.py`.

## 6. Connection to PostgreSQL

- [ ] 6.1 Add the sentences about connection poolers to the start of the guide. Update the row "PostgreSQL" in `docs/arc42/07-deployment-view.md` and the paragraph about the lock in `docs/arc42/08-cross-cutting-concepts.md`. Verify that the guide names the modes that do not work, the reason and that no pooler is tested.

## 7. Integration

- [ ] 7.1 Update the row "Installation" of the testing concept in `docs/arc42/08-cross-cutting-concepts.md`. Verify that the whole VM test passes, that `python3 dev/markdown_links.py` prints nothing and that every link to a heading of the guide from `docs/`, `README.md` and `site/` still resolves.
