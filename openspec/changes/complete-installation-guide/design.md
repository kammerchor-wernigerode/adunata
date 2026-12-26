# Design

## Context

See proposal.md for the motivation. These facts shape the approach:

- `deploy/systemd/adunata.service` uses `DynamicUser=yes` without `User=`, reads `/etc/adunata/adunata.env` and gets both passwords through `LoadCredential`. The user exists only while the unit runs, and only root reads the password files.
- For NixOS the guide has two blocks. One takes the environment from `/proc/$pid/environ` of the running service. The other adds an `ExecStartPre` for a service that is down. No test runs either of them.
- `nix/test.nix` starts one virtual machine per way of installing. On the machine `binary` NixOS creates the database, and `trust` lets every connection in. The machine `container` uses Podman, while the guide uses `docker compose`.
- `server/src/database.rs` takes the lock for migrations with `pg_try_advisory_lock`, which belongs to the session of PostgreSQL, and holds it across several transactions.
- The job `changes` in `.github/workflows/ci.yaml` treats every path in `docs/` as one that no test of server or client reads.
- Release tags have the form `v0.1.0`. No release exists yet.

## Goals / Non-Goals

**Goals:**

- An operator can copy each command and change only names, addresses and values.
- The text that an operator copies is the text that the test runs.

**Non-Goals:**

- No change to the server, the NixOS module, the example unit or the image.
- No wrapper script and no new command of the binary.
- No example for a second proxy and no test with a connection pooler.
- No rewrite of `docs/operating/backup.md`.

## Decisions

### Caddy as the example proxy

The guide gets a section "Reverse proxy" with this Caddyfile:

```
adunata.example.org {
  header Strict-Transport-Security "max-age=31536000"
  reverse_proxy 127.0.0.1:8080
}
```

Caddy gets the certificate, redirects HTTP to HTTPS and sets `X-Forwarded-For` by itself. It drops the value that a client sends, so nobody can forge an address. nginx was the alternative. It needs a certificate from another tool and a line for each header, so the example would be longer and easier to get wrong. The header leaves out `includeSubDomains` and `preload`, because they bind other services of the domain. The guide says that browsers then refuse plain HTTP for this host for a year.

The block is indented with two spaces, because `.editorconfig` allows no tabs in Markdown.

The section takes over what the first paragraph of the guide says about the `Content-Security-Policy` and links to the reference of `ADNT_HTTP_TRUSTED_PROXIES`. For the container it links to the existing paragraph about the gateway. One sentence says that on NixOS the two inner lines go into `services.caddy.virtualHosts."adunata.example.org".extraConfig` and that the firewall has to open the ports 80 and 443, which `services.caddy` does not do by default.

No record is needed, because the deployment view holds the subject. The proxy stays the choice of the operator.

### Database of the release binary with `createuser` and `createdb`

After the commands that install the files and before the start, the guide has the operator write the passwords and run:

```sh
sudo -u postgres createuser --pwprompt adunata
sudo -u postgres createdb --owner=adunata adunata
```

`backup.md` uses the same two programs. `--pwprompt` keeps the password out of the arguments of a process and out of the history of the shell, which a statement `CREATE ROLE … PASSWORD` in `psql` would not. The guide says to enter the password from `/etc/adunata/database-password`. No record is needed, because these are steps for operators and no architecture.

### `systemd-run` for the release binary

One command serves a running service and one that is down. It starts a transient unit that gets its settings and passwords the way the example unit does:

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

`--pipe` and `--wait` hand the output and the exit status to the operator. The name of the unit is fixed, because the path of a credential contains it and `systemd-run` does not expand `%d` in a variable. The user has the name that the service has, so a file that the service may read stays readable.

The block of NixOS that reads `/proc` was the alternative. It needs a running service and `runuser` with a name that only `nss-systemd` resolves, which a distribution may lack. A sentence says that the command reads `adunata.env` and not the changes from `systemctl edit`, so a setting from there has to be added with `--setenv` and another line, such as `LoadCredential=`, with `--property`.

No record is needed, because the commands belong to the guide.

### NixOS keeps its two ways

On NixOS the settings live in the unit in the store and in no file with a fixed path, so the command above does not fit. The block for the running service and the block with `ExecStartPre` stay. Each becomes complete, so that no text says to replace the last line of another block. For a service that is down, the guide says that the same block takes `grant-organizer` in place of `config --unset`, that the block starts the service and that the output goes to `journalctl -u adunata`. Bash and systemd both read the line with the command, so the guide limits that block to values without characters that one of them replaces. Rules for escaping them for both were the alternative. They are easy to get wrong, while the block for the running service needs only the quotes of the shell.

A script in the module was the alternative. It would add an interface to maintain for a rare task, and the issue asks for a command in the guide.

### Container with `docker compose exec` and `docker compose run`

`docker compose exec adunata adunata …` serves the running service and `docker compose run --rm adunata adunata …` the one that is down. Both exist in the guide for `config`. It now writes both out for `grant-organizer` too.

### The test reads the guide

`nix/test.nix` reads `docs/operating/installation.md` and takes the fenced blocks from it by heading and by a piece of their text. A block that it does not find, or finds more than once, fails the test with the text it looked for. The test runs a block unchanged where it can. It replaces only what a virtual machine without a network cannot have, such as the certificate of a public authority.

A copy of each command in the test was the alternative. It drifts as soon as someone edits one of the two. A script in `dev/` that compares both was another. It needs the same search for blocks and an exception for each difference.

The job `changes` now counts `docs/operating/installation.md` as code, so that a change to the guide alone runs the VM test. The price is a full run of CI for each change to this file. Without it, a broken command would reach `main` and fail the next unrelated pull request. `docs/maintenance/ci.md` describes this.

- **Release binary**: the machine `binary` loses `ensureDatabases`, `ensureUsers` and the rule `trust` and asks for a password on `127.0.0.1`. The test creates user and database with the block of the guide. `createuser` reads the password from standard input when it has no terminal, for example under `setsid`.
- **Container**: the machine `container` gets Docker with Compose next to Podman. A small Compose file of the test has a service `adunata` with the image under test and the network of the host. The Compose file of the guide needs the image of PostgreSQL, which the machine cannot pull.
- **Proxy**: the machine `nixos` runs Caddy with the Caddyfile of the guide after a global block with `local_certs`. Requests from `127.0.0.2` and `127.0.0.3` stand for two clients, because only `127.0.0.1` is a trusted proxy. Adunata answers a request beyond the limit like any other, so the test looks at the queued mail and not at the status.
- **Proof of a grant**: the first organizer of the machines has the address of the example. The test therefore takes the role away in the database before each command and looks for it afterwards.

This is tooling for tests and CI, so it gets neither a section nor a record of its own. The row "Installation" of the testing concept says what the level proves.

### Direct connection or a pooler in session mode

The guide states the rule from the code and says that no pooler is tested. In transaction or statement mode the pooler hands the next transaction to another session, which does not hold the lock. The guide recommends the direct connection, because Adunata keeps at most five connections in its pool and gains nothing from another one. A test with PgBouncer was the alternative. It would promise support that nobody asked for.

No record is needed, because the concept of persistence and migrations holds the subject.

### A tag in the input of the flake

The example uses `github:kammerchor-wernigerode/adunata/v0.1.0` and says to put the tag of the newest release there, with a link to the list of releases. The version is the one that the table of image tags uses as its example. A branch `stable` that follows releases was the alternative. It needs a step in the release workflow, and an update of the flake would then install a release that nobody chose.

### Sections of arc42

- `07-deployment-view.md`: the row "Reverse proxy" says that the proxy sets `Strict-Transport-Security`, because Adunata listens on plain HTTP and does not set it. The row "PostgreSQL" says that Adunata connects directly or through a pooler that keeps one session per connection and links to the concept.
- `08-cross-cutting-concepts.md`, "Persistence and migrations": the paragraph about the lock says that it belongs to the session, so a pooler in transaction or statement mode breaks it.
- `08-cross-cutting-concepts.md`, "Testing": the row "Installation" says that the commands of the installation guide run as written.

No decision of this change needs a record in `docs/decisions/`.

## Risks / Trade-offs

- [A pooler in session mode can still refuse Adunata. The driver sends `extra_float_digits` when it connects, which PgBouncer may reject without a setting of its own.] → The guide recommends the direct connection and says that no pooler is tested.
- [`systemd-run` with `LoadCredential` needs systemd 247 or newer.] → The example unit uses `LoadCredential` too, so it sets the same limit.
- [The tag in the example does not exist before the first release.] → The guide says to take the tag of the newest release, links the list and says that this way of installing needs a release.
- [Docker and a second copy of the image need more disk and memory in the machine `container`.] → Raise the size of the virtual machine if the image does not fit.
- [The gate of the factory does not run the VM test.] → The tasks ask for `nix build .#vmChecks.nixos`, and CI runs it on the pull request.
