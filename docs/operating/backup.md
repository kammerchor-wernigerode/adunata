# Backup and restore

A backup of an instance has three parts: the database, the settings and the secrets. The database also holds the [settings that changed while Adunata ran](configuration.md#settings-in-the-database). Adunata keeps no other data that needs a backup.

A backup holds [personal data](personal-data.md). It also holds the content of mail that still waited for delivery, including personal links and sign-in links. Anyone who can read it can use these links. Protect a backup as well as the database itself. The same goes for the copy of the secrets.

The commands on this page assume that the database and its user are both named `adunata`, as in the [installation guide](installation.md). Run them as root on NixOS and with the release binary and in the directory of the Compose file with the container. If PostgreSQL runs on another host, run the commands for the database there as root, in the form for NixOS and the release binary. This also holds if Adunata runs in a container. The commands that stop and start Adunata stay on the host of Adunata. Where a block begins with such a command, run that line first without the `&&` at its end, and then the rest of the block for NixOS on the host of PostgreSQL.

For [Podman with systemd](installation.md#podman-with-systemd), run the commands for the container as root with these replacements. They work in every directory:

|Compose|Podman with systemd|
|-|-|
|`docker compose exec -T postgres`|`podman exec --interactive adunata-postgres`|
|`docker compose stop adunata`|`systemctl stop adunata`|
|`docker compose up --detach adunata`|`systemctl start adunata`|
|`docker compose up --detach postgres`|`systemctl start adunata-postgres`|
|`docker compose logs postgres`|`journalctl -u adunata-postgres`|
|Set `image` in the Compose file|Set `Image` in `/etc/containers/systemd/adunata.container` and run `systemctl daemon-reload`|
|`docker save` and `docker load`|`podman save` and `podman load`|
|`"sha256:$(docker compose images --quiet adunata)"`|`"$(podman inspect adunata --format '{{.Image}}')"`, while Adunata runs, or else the image that `Image` in `adunata.container` names|
|The command that prints the image with its digest|`podman inspect adunata --format '{{.ImageName}} {{.ImageDigest}}'`, while Adunata runs|

On a new host, put the files back, create each secret from its saved value, such as `podman secret create adunata-database-password <file>`, and run `systemctl daemon-reload`. Do this before you start PostgreSQL. Delete the files with the values afterwards.

## Back up

### Settings and secrets

Copy the settings and the secrets whenever they change.

|Installation|Settings|Secrets|
|-|-|-|
|[NixOS](installation.md#nixos)|The configuration of the system with its `flake.lock` and every file outside it that it names, such as the [configuration file](configuration.md#configuration-file) in `services.adunata.configFile`, an environment file or the certificate of an authority in `sslrootcert`|The files that `services.adunata.database.passwordFile` and `services.adunata.smtp.passwordFile` name. If a secret manager such as sops-nix or agenix creates them from encrypted files, also the key that decrypts these files, often the SSH host key|
|[Container](installation.md#container)|The Compose file with its override files, `.env`, every file under `env_file` and every file it mounts, such as a [configuration file](configuration.md#configuration-file) or the certificate of an authority|The files under `secrets` in the Compose file, such as `database-password`|
|[Podman with systemd](installation.md#podman-with-systemd)|The files in `/etc/containers/systemd`, `/etc/adunata/adunata.env` and every file that they mount|The value of every secret that the files name under `Secret`. `podman secret inspect --showsecret --format '{{.SecretData}}' adunata-database-password` prints the one of the database|
|[Release binary](installation.md#release-binary)|`/etc/adunata/adunata.env`, the unit `/etc/systemd/system/adunata.service`, the directory `/etc/systemd/system/adunata.service.d` with the changes from `systemctl edit` and every file that the settings name|`/etc/adunata/database-password` and `/etc/adunata/smtp-password`|

Settings can hold a secret as a plain value, see [Secrets](configuration.md#secrets). Protect such settings like a secret.

Without the key of its secret manager, a new NixOS host cannot create the password files. This key opens every secret that is encrypted for it, so protect it at least as well as these secrets.

### Database

Adunata can keep running during the backup. The command writes the whole database as it was at one moment into the file `adunata.dump`, which only your user can read.

On NixOS and with the release binary:

```sh
dump=$(mktemp adunata.dump.XXXXXX) &&
sudo -u postgres pg_dump --format=custom adunata > "$dump" &&
mv -f "$dump" adunata.dump ||
{ rm -f "$dump"; false; }
```

With the container:

```sh
dump=$(mktemp adunata.dump.XXXXXX) &&
docker compose exec -T postgres pg_dump --username=adunata --format=custom adunata > "$dump" &&
mv -f "$dump" adunata.dump ||
{ rm -f "$dump"; false; }
```

Each run writes to a temporary file of its own and replaces an existing `adunata.dump` only when the new backup is complete. An interrupted run can leave its temporary file behind, named `adunata.dump.` and six more characters. Delete it, because it can hold personal data. Copy `adunata.dump` to another host.

Note the release of Adunata with each backup, because a restore needs that release or a newer one:

- On NixOS it is the revision of the input `adunata` in `flake.lock`. This is the running release only if the running system was built after the last change of `flake.lock`. It is not if the rebuild is missing or failed, if `nixos-rebuild boot` still waits for a reboot or if the host is back on an older generation after a rollback or a reboot. Then note the revision from the `flake.lock` that the running system was built from, for example from its version history. With the [release binary on NixOS](installation.md#release-binary-on-nixos), also note the `version` in its package, because that is the release that runs.
- With the container it is the digest of the image that runs. The tag is not enough, because tags such as `latest` move on. This command prints the image with its digest:

  ```sh
  docker image inspect --format '{{index .RepoDigests 0}}' "$(docker compose images --quiet adunata)"
  ```

  The command needs the container of Adunata to exist. Without it, put the image from the Compose file in place of `"$(docker compose images --quiet adunata)"`. This gives the right digest only if nobody has pulled, built or loaded another image under its tag since Adunata last ran.

  An image from a build of your own or from `docker load` may be in no registry, even if the command prints a digest. Then save the image that runs by its ID and keep that copy with the backup. This command writes it to `adunata-image.tar`:

  ```sh
  docker save --output adunata-image.tar "sha256:$(docker compose images --quiet adunata)"
  ```

  Without the container of Adunata, put the image from the Compose file in place of everything in quotes. The condition above applies here too.

  If the command fails with `No such image`, another image has taken the tag and Docker has removed the one that runs. Nobody can save that image any more. A restore of this backup then needs another image that you have of the same or a newer release. Save that one with the command above and its name in place of everything in quotes, which starts nothing. Do not recreate the container only for the copy. That starts the other image on the current database, so it is an [update](installation.md#updates). If it migrates the database, the release that ran before [may no longer start](installation.md#return-to-an-older-release) on it. Whenever you do recreate it, make a new backup afterwards.

- With the release binary, `adunata --version` prints it.

## Restore

A restore takes the instance back to the moment of the backup:

- Every answer and every change since then is lost.
- Whatever someone deleted or revoked since then is back, including personal links.
- The [settings in the database](configuration.md#settings-in-the-database) are back at their values from then, including the retention periods.
- Links that Adunata created since then no longer work, such as those in invitations, reminders and sign-in mails. Organizers send the invitations again to members who hold such a link.
- Mail that waited at the time of the backup goes out again once Adunata starts, even if Adunata had already sent it after the backup. A mail older than the hours in [`mail.retry-hours`](configuration.md#failed-deliveries) gets one attempt and loses its content if that attempt fails, so check that the mail server accepts mail from this instance before you start Adunata. A sign-in mail whose link has expired does not go out, unless an earlier release queued it [without an expiry](configuration.md#failed-deliveries).
- Adunata deletes restored data such as responses, comments, line-ups and shortlists as soon as it starts if their [retention period](configuration.md#settings) has ended by today.

The steps keep the current database under the name `adunata_before_restore`, so a damaged backup costs no data. If a command fails, stop there and go on only once it has succeeded.

### 1. Prepare the host

Stop every scheduled backup and every job that copies the dump to another host, and wait until a running one has ended. Otherwise a backup during the restore can replace the dump with one of the new, empty database. On NixOS, also turn them off in the configuration, because a later rebuild would start them again. Do not rebuild for that now, because a rebuild can also change the release.

If a `restore.dump` is already there, an earlier restore has not been finished, because step 5 deletes that file:

- If you go on with that restore, keep `restore.dump`, the release that you noted then and the copy of its image. Skip the next command and do not note the running release again. `adunata.dump` can hold the empty database by now, and the host can already run another release.
- If that restore worked and you want to restore another backup, first delete its old database and `restore.dump` with the commands of step 5. Leave the scheduled backups off.

If you do not know how far it got, list the databases and look at them as [step 2](#2-set-the-current-database-aside) describes before you copy or delete anything.

Then copy the dump that you want to restore to `restore.dump`, which step 3 reads and only your user can read:

```sh
install -m 0600 adunata.dump restore.dump
```

Use the release that wrote the backup. A newer release works too, within the limits that [Updates](installation.md#updates) names. An older release exits with [status 65](installation.md#commands) if its newest migration is below the oldest schema version in the backup, which means that the database in the backup [no longer supports it](installation.md#return-to-an-older-release). PostgreSQL must have the same major version as the one that wrote the backup or a newer one.

If the host still has its settings and secrets, keep them. Skip the rest of this paragraph if you go on with an earlier restore, because you did this then. Note the release that it runs now, as you do [with each backup](#database), because you need it if you return to the current database in step 4. If its image is in no registry, save it with the command there, but under the name `adunata-image-before-restore.tar`. Otherwise it replaces the `adunata-image.tar` that you kept with the backup. If saving fails with `No such image`, go on without the copy and do not make a new backup now. A return then has to use an image that you still have.

If the host runs another release than the one you want, select that release before you go on. Otherwise a newer release migrates the restored database again:

- On NixOS, run this command in the directory of the system flake with the revision that you noted with the backup, and then rebuild the system:

  ```sh
  nix flake update adunata --override-input adunata github:kammerchor-wernigerode/adunata/<revision>
  ```

  With the [release binary on NixOS](installation.md#release-binary-on-nixos), this revision selects only the module. Before you rebuild, also set `version` and the hash in its package to the release that you noted.

  The rebuild can start Adunata on the current database, so stop it afterwards with `systemctl stop adunata`. A newer release may then have migrated that database already, so that the previous release may no longer start on it. An older release stops by itself with status 65, but only if the current database no longer supports it.
- With the container, set `image` in the Compose file to the image with the digest that you noted with the backup. If you kept a copy of the image instead, load it with `docker load` and set `image` to the ID or the tag that the command prints. Do not start Adunata yet.
- With the release binary, install only the file `adunata` from the archive of that release to `/usr/local/bin/adunata`.

On a new host, install that release and put the settings and secrets back:

- On NixOS, put the files with the secrets, the key of a secret manager and the other files outside the configuration back first. Then put the configuration from the backup back and turn off any scheduled backup in it. Its `flake.lock` can be older than the dump, so select the revision that you noted with the backup, with the command above. Only then build the system.
- With the container, put the Compose file and all files that belong to it back. Set `image` as above and do not start the services yet.
- With the release binary, follow the [installation guide](installation.md#release-binary) up to and including the commands that unpack and install the archive, but do not start the service. Those commands write example settings and empty password files. So put the settings and secrets from the backup back only after them, over these files. Then load the unit and create the database user, because the dump does not hold it. The last command asks for the password, which is the one in `/etc/adunata/database-password`:

  ```sh
  systemctl daemon-reload
  systemctl enable adunata
  sudo -u postgres createuser --pwprompt adunata
  ```

The NixOS module and the PostgreSQL image create the database user themselves. A new PostgreSQL on another host needs `createuser` too, with the database password from the secrets in the backup.

Before you go on, check again that no backup is scheduled. A rebuild or the settings that you put back can have started the schedule.

### 2. Set the current database aside

First list the databases, because an earlier restore can have left some behind.

On NixOS and with the release binary:

```sh
sudo -u postgres psql --list
```

With the container, the loop waits until PostgreSQL has set itself up on a new host. If it has not ended after two minutes, stop it with Ctrl+C and look for the cause with `docker compose logs postgres`:

```sh
docker compose up --detach postgres &&
until docker compose exec -T postgres pg_isready --host=127.0.0.1; do sleep 1; done &&
docker compose exec -T postgres psql --username=adunata --list
```

If the list holds neither `adunata_restored` nor `adunata_before_restore`, go on with [the commands that set the database aside](#set-aside). Otherwise clear up first:

- `adunata_restored` is left from an earlier return to the old database. Look at its data and delete it with the `dropdb` command of step 5 and this name. While it exists, the return in step 4 fails. If the list holds no `adunata_before_restore`, then go on with [Set aside](#set-aside).
- `adunata_before_restore` is left from an earlier restore. After an interrupted restore it can be the only copy of the current data, so find out [how far that restore got](#after-an-earlier-restore) before you delete anything.

#### After an earlier restore

Skip this section if the list held no `adunata_before_restore`. If the list held no `adunata` either, go straight to the second case below. Otherwise check whether `adunata` holds data. This command lists its tables without those of PostgreSQL itself.

On NixOS and with the release binary:

```sh
sudo -u postgres psql --dbname=adunata --command='SELECT schemaname, relname FROM pg_stat_user_tables'
```

With the container:

```sh
docker compose exec -T postgres psql --username=adunata --dbname=adunata --command='SELECT schemaname, relname FROM pg_stat_user_tables'
```

`adunata` has no tables only if the command prints `(0 rows)`. An error, such as a failed connection, does not prove that it is empty. Fix the cause and run the command again. The same goes for every query below.

If the command lists tables, count the members with `SELECT count(*) FROM roster.members` in place of its query, once with `--dbname=adunata` and once with `--dbname=adunata_before_restore`. Another release can use another schema or name for that table. Then take both from the list of tables of that database. A reboot or a rebuild can have started Adunata on the empty database. Then `adunata` has the table, but its count is 0, or 1 for the first organizer from the settings.

A count of 0 or 1 alone does not prove that, because a small instance can have a single member. So also look at the other data in `adunata`, such as its gatherings with `SELECT count(*) FROM planning.gatherings`. If that table is missing, look for it in the list of tables too. A start creates no gathering. If `adunata` holds anything besides the first organizer, it holds data.

- If `adunata` holds data, the earlier restore got through step 3 or someone has used the database since. Look at the data in both databases. If `adunata` holds the data of the backup and you have not finished that restore, go on with step 4. If you want to restore another backup and `restore.dump` is still the copy from that restore, go back to the second case in step 1. Otherwise delete `adunata_before_restore` once nobody needs it and go on with [Set aside](#set-aside). Run only the `dropdb` command of step 5 for that and keep `restore.dump`, because step 3 reads it.
- If `adunata` is missing from the list of databases, has no tables or holds only what such a start created, the earlier restore stopped before the end of step 3. `adunata_before_restore` then holds the current data. Keep it, run the following commands in place of those under [Set aside](#set-aside) and then go on with step 3.

The following commands delete `adunata` and create it again, so run them only in this last case. As under [Set aside](#set-aside), no other session may be connected to `adunata`. If PostgreSQL reports that the database is being accessed by other users, nothing has been deleted. End these sessions and run all commands of the block again.

On NixOS and with the release binary:

```sh
systemctl stop adunata &&
sudo -u postgres dropdb --if-exists adunata &&
sudo -u postgres createdb --owner=adunata adunata
```

With the container:

```sh
docker compose stop adunata &&
docker compose exec -T postgres dropdb --username=adunata --if-exists adunata &&
docker compose exec -T postgres createdb --username=adunata adunata
```

#### Set aside

These commands stop Adunata, rename the current database and create an empty one. A new host can have a database already, because the NixOS module and the PostgreSQL image create one. If the host has no database `adunata`, leave out the line with `ALTER DATABASE`.

PostgreSQL renames a database only while nobody is connected to it. So first end every other session, such as one of a monitoring tool or an open `psql`. If PostgreSQL reports that the database is being accessed by other users, nothing has been renamed. End these sessions and run the commands again.

If PostgreSQL reports that `adunata_before_restore` already exists, nothing has been renamed either. Go on with [After an earlier restore](#after-an-earlier-restore).

On NixOS and with the release binary:

```sh
systemctl stop adunata &&
sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
sudo -u postgres createdb --owner=adunata adunata
```

With the container:

```sh
docker compose stop adunata &&
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
docker compose exec -T postgres createdb --username=adunata adunata
```

### 3. Restore the database

Run this command only after every command of step 2 that applies to you has succeeded. It restores everything or nothing. If it fails, the new database stays empty and you can run the command again. To use another backup, copy that one to `restore.dump` first with the `install` command of step 1, so that only your user can read the copy. It does not restore rights that you granted to other database users, such as one for monitoring. Grant them again afterwards.

On NixOS and with the release binary:

```sh
sudo -u postgres pg_restore --single-transaction --no-owner --no-privileges --role=adunata --dbname=adunata < restore.dump
```

With the container:

```sh
docker compose exec -T postgres pg_restore --username=adunata --single-transaction --no-owner --no-privileges --dbname=adunata < restore.dump
```

### 4. Start Adunata

From here on, Adunata sends the waiting mail and deletes expired data, as the list under [Restore](#restore) says. To keep that data, raise the retention periods in the environment or the configuration file before you start Adunata. They win over the periods in the restored database.

If you only try out a backup, turn on [mail confinement](installation.md#mail-confinement) before you start Adunata. It needs two settings and the option `--dev` in the command of the service. On NixOS, set both settings as variables in `systemd.services.adunata.environment` and replace `systemd.services.adunata.serviceConfig.ExecStart` with `lib.mkForce`. Make these and all other changes to the settings in one rebuild, because the rebuild can start Adunata. Without confinement the waiting mail with its sign-in links and personal links goes to the real recipients.

If you try it out on another host, also set [`public-url`](configuration.md#settings) to the address of that host before you start Adunata, on NixOS with `services.adunata.http.publicUrl` in the same rebuild. With the address of the production instance, Adunata refuses every change from a page of the trial host with status 403, even the request for a sign-in link. Links in new mail then point to the production instance. The waiting mail from the backup keeps its links to the production instance in any case, so opening one acts there.

On NixOS and with the release binary:

```sh
systemctl start adunata
```

With the container:

```sh
docker compose up --detach adunata
```

Check the [health](installation.md#health) of the instance, sign in and look at the data.

If the backup turns out to be the wrong one, you can return to the old database. These commands keep the restored database under the name `adunata_restored` and give the old one its name back. PostgreSQL renames both or none. As in step 2, no other session may be connected to them.

On NixOS and with the release binary:

```sh
systemctl stop adunata &&
sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_restored; ALTER DATABASE adunata_before_restore RENAME TO adunata'
```

With the container:

```sh
docker compose stop adunata &&
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata RENAME TO adunata_restored; ALTER DATABASE adunata_before_restore RENAME TO adunata'
```

Before you start Adunata again, select the release that ran before step 1 and that you noted there, if you changed it. If you saved its image as `adunata-image-before-restore.tar`, load that file as in step 1. Also undo every setting that you changed only for the restore, such as mail confinement, raised retention periods and `public-url`. With confinement still on, the waiting mail of the old database goes to the test mailbox and counts as sent, so members never get it. With raised retention periods, their data stays longer than it should. With the `public-url` of another address, links in new mail point there and Adunata refuses every change from a page under the right address. Leave the scheduled backups off until step 5.

On NixOS, make all of these changes first and then rebuild once, because the rebuild can start Adunata. Select the release with the command of step 1 and the revision that you noted there, but do not rebuild before the settings are undone as well.

Then start Adunata with the command at the beginning of this step.

### 5. Finish the restore

Once you have decided which database stays, start the scheduled backups and the jobs that copy the dump again, on NixOS by turning them on in the configuration and rebuilding. Do this whether you kept the restored database or returned to the old one. On a host where you only try out a backup, keep them off, because they could replace the copy of the production instance.

The old database still holds personal data. Delete it once the instance works, because the next restore needs its name as well. If you returned to the old database in step 4, put `adunata_restored` in place of `adunata_before_restore` in the command.

On NixOS and with the release binary:

```sh
sudo -u postgres dropdb adunata_before_restore
```

With the container:

```sh
docker compose exec -T postgres dropdb --username=adunata adunata_before_restore
```

`restore.dump` holds personal data too. Delete it as well, also after a return to the old database:

```sh
rm restore.dump
```
