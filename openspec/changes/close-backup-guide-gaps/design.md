# Design

## Context

See [proposal.md](proposal.md) for the motivation. The guide is one page with a section for the backup and five steps for the restore. Its commands come in one form for NixOS and the release binary and one for the container. These facts shape the additions:

- The NixOS module puts the service into `multi-user.target`, so a rebuild or a reboot can start Adunata. A rebuild can also start a timer again that someone stopped.
- `ensureDatabases` of the module creates a missing database `adunata` when PostgreSQL starts.
- `with_origin_check` in `server/access/adapters/src/origin.rs` answers a changing request whose `Origin` differs from `public-url` with status 403.
- The outbox holds the finished text of a mail, so waiting mail keeps the links it was written with.

## Goals / Non-Goals

**Goals:**

- No path through the guide deletes the only copy of data or lets waiting mail out by accident.
- An operator without any of these cases reads little more than before.

**Non-Goals:**

- A new test that restores a backup and any change to the behaviour of Adunata, from the issue. The existing subtest in `nix/test.nix` only follows the commands of the guide, so it copies the dump to `restore.dump` and reads the copy.
- A guide to scheduled backups or to a secret manager.

## Decisions

### Stop backups and copy the dump at the start of step 1

The issue asks for both before step 2. They come first in step 1, because every minute before the copy is a chance for a scheduled backup to replace the dump. The operator stops the schedule and every job that copies the dump to another host, waits for a running one to end and then copies the chosen dump to `restore.dump`, readable only by their user:

```sh
install -m 0600 adunata.dump restore.dump
```

Step 3 reads `restore.dump` in both forms. On NixOS the operator also turns the schedule off in the configuration, because the rebuilds of steps 1 and 4 would start it again. The end of step 1 says to check again that no backup is scheduled, because the settings put back on a new host can start the schedule. The backups start again at the start of step 5, once the operator has decided which database stays, so an operator who keeps the restore reads it too. A trial host keeps them off, because its job could replace the copy of the production instance. Step 5 deletes `restore.dump`, because it holds personal data.

A `restore.dump` that is already there shows an earlier restore that was not finished. The guide says so above the copy command. To go on with that restore, the operator keeps the file and the release noted then, because `adunata.dump` can hold the empty database by now and the host can already run another release. If that restore worked and another backup is wanted, the operator first deletes what step 5 deletes.

### One rebuild for the return on NixOS

The commands that rename the databases stay first, because the rebuild must start Adunata on the old database. After them, the operator on NixOS changes the revision with the command of step 1, removes mail confinement, the raised retention periods and a changed `public-url`, and only then rebuilds once. The text gives the reason: the rebuild can start Adunata, and with confinement still on, waiting mail of the old database goes to the test mailbox and counts as sent. With the container and the release binary nothing starts before the start command, so there the order does not matter as long as all of it comes before that command.

### `public-url` of a trial host

The paragraph about trying out a backup gains the setting, on NixOS as `services.adunata.http.publicUrl` in the same rebuild as mail confinement. The guide links the configuration reference for the rules of the address and does not repeat them.

The issue says that a sign-in link requested on the trial host does not sign in there. The code is stricter: with the address of production, the browser cannot even request the link, because Adunata refuses each change from a page under another address. The guide states that, and that links in new mail point to production. It adds that waiting mail from the backup keeps its links to production in any case, so opening one acts there. The return to the old database undoes the setting with the others, because the production address would otherwise get the refusals.

### Revision on NixOS

On a new host the operator puts the files back, runs the existing `nix flake update adunata --override-input` command with the noted revision in the directory of the configuration, and then builds. The guide shows that command once and refers to it. If `flake.lock` already holds the revision, the command changes nothing, so no condition is needed.

Where the guide says to note the revision, it says that this is the running release only if the running system was built after the last change of `flake.lock`. That is narrower than the condition of the issue, because a successful rebuild does not run yet after `nixos-rebuild boot` and no longer runs after a rollback. If the condition does not hold, the operator notes the revision from the `flake.lock` that the running system was built from, for example from its version history. Reading the revision from the running binary was rejected, because it would need a change to Adunata.

### Key of a secret manager

The row for NixOS names the key next to the password files, with sops-nix and agenix as examples and the SSH host key as a common case. The step for a new host puts the key back before the build. The guide says that this key opens every secret it encrypts, so it needs at least the protection of the secrets.

### Go on after an interrupted restore

Step 2 first has the operator list the databases with `psql --list`, before its commands. With the container, PostgreSQL has to run for that, so this block starts it and waits for it, and the later blocks of the step do not repeat that. The section for an earlier restore comes before the commands that set the database aside, so an operator who reads from top to bottom never checks a database that they have just set aside. The text separates these cases:

|State|What the operator does|
|-|-|
|`adunata_restored` exists|Look at it and delete it with the `dropdb` command of step 5 and this name, because the return in step 4 fails while it exists. Then go on under "Set aside" if there is no `adunata_before_restore`|
|`adunata_before_restore` exists, `adunata` is missing or empty|The restore stopped. Keep `adunata_before_restore`, run the commands below in place of those under "Set aside" and go on with step 3|
|`adunata_before_restore` exists, `adunata` holds data|An earlier restore got through step 3, or someone has used the database since. Look at both. Go on with step 4 if that restore is not finished. For another backup, a `restore.dump` of that restore leads back to step 1. Otherwise delete the old database with only the `dropdb` command of step 5, because step 3 still reads `restore.dump`, and run the commands under "Set aside"|

The list of databases tells whether `adunata` is missing. The query `SELECT schemaname, relname FROM pg_stat_user_tables` tells whether it is empty, because it lists every table outside the system schemas, whatever a release calls it. An empty database answers `(0 rows)`, which a failed connection never prints, so the guide accepts only that answer as proof. A search for the table of members was rejected, because a renamed table or an error then looks like an empty database.

A reboot or a rebuild can have started Adunata on the empty database. It then holds the table, but no member or only the first organizer from the settings. The guide names this case and treats it like an empty one. The operator compares `SELECT count(*) FROM roster.members` in both databases to see it. A count of 0 or 1 is no proof on an instance with a single member, so the guide also has them look at other data such as the gatherings, which a start never creates.

The commands to go on stop Adunata, run `dropdb --if-exists` for `adunata` and create it again. Dropping covers all three forms: missing, empty and migrated by a start. Only creating a missing database was rejected, because `pg_restore` fails on the tables of a migrated one. The guide says right before the commands that they delete `adunata`, so they are only for this case. `dropdb` refuses while another session is connected and nothing after it runs, so the guide repeats what to do about other sessions there.

A trial in a throwaway PostgreSQL 17 confirmed the states: the rename fails while the old name is taken, `dropdb --if-exists` and `createdb` lead to a working restore, and the return fails as a whole while `adunata_restored` exists.

### Save the running image by its ID

The ID comes from the container, as in the command that prints the digest:

```sh
docker save --output adunata-image.tar "sha256:$(docker compose images --quiet adunata)"
```

The prefix `sha256:` is needed, because `docker compose images --quiet` prints the ID without it and `docker save` takes 64 bare hexadecimal digits for an invalid name.

`docker load` then prints the ID instead of a tag, and `image` in the Compose file takes the ID, such as `sha256:…`. Step 1 says to set `image` to the ID or tag that the command prints, so copies saved under a tag keep working. A trial with Docker 29 and Compose 5 confirmed saving, loading and starting by ID.

The same trial showed a limit. With the containerd image store, a build under the same tag removes the old image although its container still runs. `docker save` then fails with `No such image` and writes no file. The guide names this: no copy of the running image is possible, so the operator saves another image they have of the same or a newer release, by its name and without a start. Recreating the container for the copy was rejected, because it starts that image on the current database and can migrate it, which nobody can undo. A failure is better than the wrong image. Tagging the image first was rejected, because it fails in the same case and adds a name that can move again.

During a restore, the operator notes the running release too. The same command would then replace the `adunata-image.tar` of the backup before step 1 loads it, so the guide has them save the current image as `adunata-image-before-restore.tar`. If that fails, they go on without it, because a new backup at that point serves nothing.

Without a container, the image from the Compose file is right only if nobody has pulled, built or loaded another one under its tag since Adunata last ran. The guide extends its present condition by that.

### Architecture documentation and decision records

No section of `docs/arc42/` changes, because steps for operators live in `docs/operating/`. No decision here needs a record, because all of them concern the text of that guide and none changes an existing record.

## Risks / Trade-offs

- [The commands to go on delete a database] → The guide places the check before them, names the only case they are for and never has them touch `adunata_before_restore`.
- [Step 2 grows for a rare case] → The special cases come after one command that lists the databases, so an operator without leftovers skips them.
- [Nobody runs the NixOS steps in a test] → The builder reads them against `nix/module.nix`, and a person reviews `docs/operating/`.
