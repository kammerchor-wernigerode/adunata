# Design

## Context

- All state of an instance lives in one PostgreSQL database. The migrations create five schemas and leave the table of applied migrations in `public`. They create no role and no extension.
- The database user `adunata` owns its database on NixOS and in the container. Later migrations change existing tables, so the user must also own every restored table.
- With `POSTGRES_USER: adunata`, as in the Compose file of the installation guide, `adunata` is the superuser of that PostgreSQL. On NixOS and next to the release binary the superuser is `postgres`.
- Adunata creates its schemas at every start on an empty database. On a new host the database is therefore no longer empty once the service has started, and a restore into it fails with `schema "access" already exists`.
- The bootstrap settings create the first organizer again on an empty database. An organizer after a restore therefore proves nothing about the restore.
- Delivery takes a waiting message once its next attempt is due and removes its content when the mail server accepts it. A restored database holds the message as waiting again.
- The virtual machine `container` runs PostgreSQL on its host and has no Docker Compose. A NixOS test has no network, so it cannot pull the image of PostgreSQL.

## Goals / Non-Goals

**Goals:**

- One short guide with commands that an operator can copy.
- A check that fails when the documented restore no longer yields a working instance.

**Non-Goals:**

- A command of Adunata, an option of the NixOS module or a timer for backups. Scheduling, retention and storage of backups stay with the operator.
- Backups of the files of PostgreSQL, continuous archiving and replication.
- A setting that holds back waiting mail after a restore.

## Decisions

### A guide of its own

The guide is `docs/operating/backup.md` with the title "Backup and restore". The installation guide is long already, and an operator looks for a restore under pressure. The guide links to the installation guide and the configuration reference for the place of settings and secrets where they describe it. A section in the installation guide was the alternative.

### Dump in the custom format of `pg_dump`

The backup is one file from `pg_dump --format=custom`. It is consistent while Adunata runs, so a backup needs no stop. `pg_restore --single-transaction` then restores everything or nothing. A plain SQL file with `psql` needs more options for the same safety. The command writes to a temporary file from `mktemp` and renames it once `pg_dump` succeeded. `mktemp` creates a new file that only the user who runs it can read. An existing file would keep its file mode, whatever the `umask`. A name of its own for each run also keeps two backups at the same time apart. A failed backup leaves the previous one as it is, removes its temporary file and exits with an error, so that a timer notices it. An interrupted run can leave its temporary file behind, so the guide says to delete it. A `trap` would make a command that an operator copies harder to read.

NixOS and the release binary with PostgreSQL on the same host share their commands, run as root:

```sh
dump=$(mktemp adunata.dump.XXXXXX) &&
sudo -u postgres pg_dump --format=custom adunata > "$dump" &&
mv -f "$dump" adunata.dump ||
{ rm -f "$dump"; false; }
```

The container uses the tools in the PostgreSQL container, in the directory of the Compose file:

```sh
dump=$(mktemp adunata.dump.XXXXXX) &&
docker compose exec -T postgres pg_dump --username=adunata --format=custom adunata > "$dump" &&
mv -f "$dump" adunata.dump ||
{ rm -f "$dump"; false; }
```

For PostgreSQL on another host, the guide says to run the commands for the database there in the form for NixOS, also when Adunata runs in a container, because the Compose project then has no service `postgres`. The commands that stop and start Adunata stay on its host. The tools then have the version of the server.

### Rename the old database instead of dropping it

A restore first stops Adunata, renames the existing database to `adunata_before_restore` and creates an empty one. The operator drops the renamed database once the instance works. A damaged backup then costs no data. The rename also covers a new host, where the service may already have created its schemas. Dropping the database at once or `pg_restore --clean` would destroy data before the restore has worked.

NixOS and release binary:

```sh
systemctl stop adunata &&
sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
sudo -u postgres createdb --owner=adunata adunata
sudo -u postgres pg_restore --single-transaction --no-owner --no-privileges --role=adunata --dbname=adunata < adunata.dump
systemctl start adunata
```

Container:

```sh
docker compose stop adunata &&
docker compose up --detach postgres &&
until docker compose exec -T postgres pg_isready --host=127.0.0.1; do sleep 1; done &&
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
docker compose exec -T postgres createdb --username=adunata adunata
docker compose exec -T postgres pg_restore --username=adunata --single-transaction --no-owner --no-privileges --dbname=adunata < adunata.dump
docker compose up --detach adunata
```

On a new host the image of PostgreSQL first sets up its data with a temporary server that listens only on its socket. The loop asks over TCP, so it ends once the final server answers. It has no limit of its own. The guide says when to stop it and that the log of PostgreSQL names the cause.

`--no-owner --role=adunata` makes `adunata` the owner of everything restored, whoever owned it before. `--no-privileges` leaves out rights of other database users. A user for monitoring that a new host lacks would otherwise roll back the whole restore. The guide says to grant such rights again. The migrations grant none. The sequence for NixOS was run against PostgreSQL 17.11 with all current migrations. It restored every schema and table with the owner `adunata`.

The guide splits these commands into steps, so that settings, secrets, the right release and the notice about waiting mail come before the start. The commands that set the database aside are chained with `&&`, so a failed rename stops the ones after it. A leftover `adunata_before_restore` from an earlier restore makes the rename fail, and the guide says to look at its data before deleting it. PostgreSQL also refuses the rename while another session is connected. The guide says to end such sessions first and that the commands can run again. It gives no command that ends them, because a monitoring tool connects again at once.

For a backup that turns out to be the wrong one, the guide also gives the commands that return to the old database. They rename the restored database to `adunata_restored` instead of dropping it, because a leftover `adunata_before_restore` could be much older than the live data. Both renames run in one call of `psql --command`, which PostgreSQL treats as one transaction, so either both happen or none. The start is a separate step, because the operator may have to select the previous release first. Step 1 of the guide therefore asks them to note the running release before they change it.

### What the guide says besides the commands

- Where settings and secrets live. On NixOS these are the system configuration, the files outside it that it names and the files that the `passwordFile` options name. For the container they are the Compose file, the files of its secrets and every file it mounts, such as a configuration file or an authority. For the release binary they are the files in `/etc/adunata`, the unit and its drop-in directory.
- The dump holds no database user. The NixOS module and the PostgreSQL image create it. With the release binary on a new host, the operator creates it before the restore, with the password from the backup of the secrets. The steps of the installation guide write example settings and empty password files, so the operator puts settings and secrets back after them and before the first start.
- The release must be the one that wrote the backup or a newer one, and an older one exits with status 65 if the backup holds a migration that it does not know. The guide recommends the release that wrote it and links to the section about updates, which names the limits before the first stable release. An operator therefore notes the release with each backup. On NixOS that is the revision in `flake.lock`, for the container the digest of the image and for the release binary the output of `adunata --version`. An image that is in no registry is kept as a copy from `docker save` under its tag, because Docker can print a digest for it that nobody can pull. The restore loads that copy and names its tag. Without a container the image reference gives the digest, which is right only if nobody has pulled the image since Adunata last ran. The version alone does not identify an image or a revision between two releases, and the NixOS module does not put `adunata` on the path. Before a restore on a host with another release, the operator selects the noted one, because a newer release would migrate the restored database again. On NixOS `nix flake update adunata --override-input` selects the revision, because a `rev` edited by hand no longer matches its hash. The rebuild can start the service on the current database, so the operator stops it afterwards.
- The instance returns to the state of the backup. Later answers and changes are lost, and what someone deleted or revoked since then is back, including personal links. Links created after the backup no longer work, so organizers send new ones.
- Adunata deletes data past its retention period at every start, measured against today. The guide says so before the start, because an old backup may be restored to recover exactly that data.
- Waiting mail goes out again, also when Adunata had sent it after the backup. Someone who only tries out a backup turns on mail confinement first, so that no member receives it. The NixOS module has no option for confinement, so the guide names the attributes of the unit to set and asks for one rebuild together with other settings, because a rebuild can start Adunata. The return to the old database undoes these settings.
- A backup holds personal data and the content of waiting mail with its personal links, so it needs the same protection as the database. The secrets need it as well. The guide to personal data says which data that is, so the guide for backup links there instead of listing it. The guide to personal data links back where it names backups and names the old database that a restore keeps.

### No backup before an update

The section about updates neither asks for a backup nor recommends one. Issue #490 wanted that request, and the maintainer decided against it in the review, because Adunata itself must keep the data intact during an update. It does so already. sqlx runs each migration in one transaction together with its entry in the table of applied migrations, and no migration opts out of that. A migration that fails therefore leaves no partial change, and Adunata does not start. Migrations that ran before it in the same update stay applied, so the older release may no longer start either. The section says both.

An older release still does not start on a database that a newer one has migrated. The section names a restore as a possibility for an operator who has a backup, and links to the guide there.

### Proof in the NixOS VM test

A subtest on the machine `nixos` in `nix/test.nix` runs after the subtests of the database over TLS and before "Stop gracefully". It uses the commands of the guide for NixOS literally. It runs each one on its own and stops at the first one that fails, as the `&&` of the guide does:

1. Stop Mailpit, request a sign-in link and wait until its first delivery has failed, so one message waits in the outbox and no delivery is in flight.
2. Back up the database over an existing dump that everyone can read, and assert that only its owner can read the new one.
3. Start Mailpit, make the message due with the `UPDATE` that the machine `container` already uses and wait until Mailpit holds one mail.
4. Stop Adunata, rename the database, create an empty one, restore, make the message due again and start Adunata.
5. Assert that the health endpoint reports ready, that the identifiers of the messages and of the members equal those at the time of the backup, that no table and no schema of Adunata has another owner than `adunata`, and that Mailpit receives the mail a second time.
6. Drop the renamed database.

The waiting message is data that the bootstrap settings cannot create, and it proves the notice about mail as well. The unit names no database file for Mailpit, so its count starts at zero after the restart. `request_sign_in` waits for the port of Mailpit, so the subtest needs the request without that wait. The wait for the second mail follows the existing `assert_mail_arrives`, which polls for a state.

The release binary has the same commands and gets no second run. The commands that return to the old database are no part of the subtest, because they undo what it proves. The builder runs them once by hand with the container, also with `adunata_before_restore` missing. The commands of the container differ only in how they reach PostgreSQL and are not part of the VM test, for the reason in the context. The builder runs them once by hand. A test that reads the commands out of the guide was rejected, because it needs a parser for one use.

### Architecture documentation and records

- `docs/arc42/08-cross-cutting-concepts.md`: "Persistence and migrations" says that a failed migration leaves no partial change and that the ones before it stay applied, and its text about an older release links to the guide. The row "Installation" in "Testing" adds that a restored backup starts.
- `docs/arc42/11-risks-and-technical-debt.md`: the row about the missing backup and restore goes, because the guide closes it.

No decision here needs a record. The guide is documentation for operators, and the subtest is about how tests run, which is no architecture. The way back to an older release already has its place in "Persistence and migrations".

## Risks / Trade-offs

- [The commands in the guide and in the test drift apart] → The guide names no test, but the task for the test demands the same commands, and a reviewer sees both files side by side.
- [The commands for the container have no automatic check] → They use the same tools and options, and a task runs them by hand against the Compose setup.
- [The subtest makes the VM test longer] → It adds one restart of Adunata and Mailpit and no new machine.
- [A restore sends mail again that members already received] → The guide says so before the step that starts the instance.
