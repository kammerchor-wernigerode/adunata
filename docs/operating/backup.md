# Backup and restore

A backup of an instance has three parts: the database, the settings and the secrets. The database also holds the [settings that changed while Adunata ran](configuration.md#settings-in-the-database). Adunata keeps no other data that needs a backup.

A backup holds [personal data](personal-data.md). It also holds the content of mail that still waited for delivery, including personal links and sign-in links. Anyone who can read it can use these links. Protect a backup as well as the database itself. The same goes for the copy of the secrets.

The commands on this page assume that the database and its user are both named `adunata`, as in the [installation guide](installation.md). Run them as root on NixOS and with the release binary and in the directory of the Compose file with the container. If PostgreSQL runs on another host, run the commands for the database there as root, in the form for NixOS and the release binary. This also holds if Adunata runs in a container. The commands that stop and start Adunata stay on the host of Adunata. Where a block begins with such a command, run that line first without the `&&` at its end, and then the rest of the block for NixOS on the host of PostgreSQL.

## Back up

### Settings and secrets

Copy the settings and the secrets whenever they change.

|Installation|Settings|Secrets|
|-|-|-|
|[NixOS](installation.md#nixos)|The configuration of the system with its `flake.lock` and every file outside it that it names, such as the [configuration file](configuration.md#configuration-file) in `services.adunata.configFile`, an environment file or the certificate of an authority in `sslrootcert`|The files that `services.adunata.database.passwordFile` and `services.adunata.smtp.passwordFile` name|
|[Container](installation.md#container)|The Compose file with its override files, `.env`, every file under `env_file` and every file it mounts, such as a [configuration file](configuration.md#configuration-file) or the certificate of an authority|The files under `secrets` in the Compose file, such as `database-password`|
|[Release binary](installation.md#release-binary)|`/etc/adunata/adunata.env`, the unit `/etc/systemd/system/adunata.service`, the directory `/etc/systemd/system/adunata.service.d` with the changes from `systemctl edit` and every file that the settings name|`/etc/adunata/database-password` and `/etc/adunata/smtp-password`|

Settings can hold a secret as a plain value, see [Secrets](configuration.md#secrets). Protect such settings like a secret.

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

- On NixOS it is the revision of the input `adunata` in `flake.lock`.
- With the container it is the digest of the image that runs. The tag is not enough, because tags such as `latest` move on. This command prints the image with its digest:

  ```sh
  docker image inspect --format '{{index .RepoDigests 0}}' "$(docker compose images --quiet adunata)"
  ```

  The command needs the container of Adunata to exist. Without it, put the image from the Compose file in place of `"$(docker compose images --quiet adunata)"`. This gives the right digest only if nobody has pulled the image since Adunata last ran. An image from a build of your own or from `docker load` may be in no registry, even if the command prints a digest. Then save the image under its tag with `docker save` and keep that copy with the backup.

- With the release binary, `adunata --version` prints it.

## Restore

A restore takes the instance back to the moment of the backup:

- Every answer and every change since then is lost.
- Whatever someone deleted or revoked since then is back, including personal links.
- The [settings in the database](configuration.md#settings-in-the-database) are back at their values from then, including the retention periods.
- Links that Adunata created since then no longer work, such as those in invitations, reminders and sign-in mails. Organizers send the invitations again to members who hold such a link.
- Mail that waited at the time of the backup goes out again once Adunata starts, even if Adunata had already sent it after the backup.
- Adunata deletes restored data such as responses, comments and line-ups as soon as it starts if their [retention period](configuration.md#settings) has ended by today.

The steps keep the current database under the name `adunata_before_restore`, so a damaged backup costs no data. If a command fails, stop there and go on only once it has succeeded.

### 1. Prepare the host

Use the release that wrote the backup. A newer release works too, within the limits that [Updates](installation.md#updates) names. An older release exits with [status 65](installation.md#commands) if a newer one has already migrated the database in the backup. PostgreSQL must have the same major version as the one that wrote the backup or a newer one.

If the host still has its settings and secrets, keep them. Note the release that it runs now, as you do [with each backup](#database), because you need it if you return to the current database in step 4. If it runs another release than the one you want, select that release first. Otherwise a newer release migrates the restored database again:

- On NixOS, run this command in the directory of the system flake with the revision that you noted with the backup, and then rebuild the system:

  ```sh
  nix flake update adunata --override-input adunata github:kammerchor-wernigerode/adunata/<revision>
  ```

  The rebuild can start Adunata on the current database, so stop it afterwards with `systemctl stop adunata`. A newer release may then have migrated that database already, so that the previous release no longer starts on it. An older release stops by itself with status 65, but only if the current database holds a migration that it does not know.
- With the container, set `image` in the Compose file to the image with the digest that you noted with the backup. If you kept a copy of the image instead, load it with `docker load` and set `image` to the tag that the command prints. Do not start Adunata yet.
- With the release binary, install only the file `adunata` from the archive of that release to `/usr/local/bin/adunata`.

On a new host, install that release and put the settings and secrets back:

- On NixOS, put the files with the secrets and the other files outside the configuration back first. Then build the system from the configuration in the backup with its `flake.lock`.
- With the container, put the Compose file and all files that belong to it back. Set `image` as above and do not start the services yet.
- With the release binary, follow the [installation guide](installation.md#release-binary) up to and including the commands that unpack and install the archive, but do not start the service. Those commands write example settings and empty password files. So put the settings and secrets from the backup back only after them, over these files. Then load the unit and create the database user, because the dump does not hold it. The last command asks for the password, which is the one in `/etc/adunata/database-password`:

  ```sh
  systemctl daemon-reload
  systemctl enable adunata
  sudo -u postgres createuser --pwprompt adunata
  ```

The NixOS module and the PostgreSQL image create the database user themselves. A new PostgreSQL on another host needs `createuser` too, with the database password from the secrets in the backup.

### 2. Set the current database aside

This step stops Adunata, renames the current database and creates an empty one. A new host can have a database already, because the NixOS module and the PostgreSQL image create one. If the host has no database `adunata`, leave out the line with `ALTER DATABASE`.

PostgreSQL renames a database only while nobody is connected to it. So first end every other session, such as one of a monitoring tool or an open `psql`. If PostgreSQL reports that the database is being accessed by other users, nothing has been renamed. End these sessions and run the commands again.

If PostgreSQL reports that `adunata_before_restore` already exists, a previous restore left it behind. Look at its data before you delete it as in step 5, because after an interrupted restore it can be the only copy of the current data.

On NixOS and with the release binary:

```sh
systemctl stop adunata &&
sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
sudo -u postgres createdb --owner=adunata adunata
```

With the container, the loop waits until PostgreSQL has set itself up on a new host. If it has not ended after two minutes, stop it with Ctrl+C and look for the cause with `docker compose logs postgres`:

```sh
docker compose stop adunata &&
docker compose up --detach postgres &&
until docker compose exec -T postgres pg_isready --host=127.0.0.1; do sleep 1; done &&
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata RENAME TO adunata_before_restore' &&
docker compose exec -T postgres createdb --username=adunata adunata
```

### 3. Restore the database

Run this command only after every command of step 2 has succeeded. It restores everything or nothing. If it fails, the new database stays empty and you can run the command again, for example with another backup. It does not restore rights that you granted to other database users, such as one for monitoring. Grant them again afterwards.

On NixOS and with the release binary:

```sh
sudo -u postgres pg_restore --single-transaction --no-owner --no-privileges --role=adunata --dbname=adunata < adunata.dump
```

With the container:

```sh
docker compose exec -T postgres pg_restore --username=adunata --single-transaction --no-owner --no-privileges --dbname=adunata < adunata.dump
```

### 4. Start Adunata

From here on, Adunata sends the waiting mail and deletes expired data, as the list under [Restore](#restore) says. To keep that data, raise the retention periods in the environment or the configuration file before you start Adunata. They win over the periods in the restored database.

If you only try out a backup, turn on [mail confinement](installation.md#mail-confinement) before you start Adunata. It needs two settings and the option `--dev` in the command of the service. On NixOS, set both settings as variables in `systemd.services.adunata.environment` and replace `systemd.services.adunata.serviceConfig.ExecStart` with `lib.mkForce`. Make these and all other changes to the settings in one rebuild, because the rebuild can start Adunata. Without confinement the waiting mail with its sign-in links and personal links goes to the real recipients.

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

If you changed the release in step 1, now select the release again that ran before it and that you noted there. If you turned on mail confinement or raised the retention periods for the restore, undo that as well. Otherwise members get no mail, or their data stays longer than it should. Then start Adunata with the command at the beginning of this step.

### 5. Delete the old database

The old database still holds personal data. Delete it once the instance works, because the next restore needs its name as well. If you returned to the old database in step 4, put `adunata_restored` in place of `adunata_before_restore` in the command.

On NixOS and with the release binary:

```sh
sudo -u postgres dropdb adunata_before_restore
```

With the container:

```sh
docker compose exec -T postgres dropdb --username=adunata adunata_before_restore
```
