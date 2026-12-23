# Backup and restore

A backup of an instance has three parts: the database, the settings and the secrets. Adunata stores nothing anywhere else.

A backup holds personal data. It also holds the content of mail that still waited for delivery, including personal links and sign-in links. Anyone who can read it can use these links. Protect a backup as well as the database itself. The same goes for the copy of the secrets.

The commands on this page assume that the database and its user are both named `adunata`, as in the [installation guide](installation.md). Run them as root on NixOS and with the release binary and in the directory of the Compose file with the container. If PostgreSQL runs on another host, run the commands for the database there.

## Back up

### Settings and secrets

Copy the settings and the secrets whenever they change.

|Installation|Settings|Secrets|
|-|-|-|
|[NixOS](installation.md#nixos)|The configuration of the system with its `flake.lock`|The files that `services.adunata.database.passwordFile` and `services.adunata.smtp.passwordFile` name|
|[Container](installation.md#container)|The Compose file with its override files, `.env`, every file under `env_file` and every file it mounts, such as a [configuration file](configuration.md#configuration-file) or the certificate of an authority|The files under `secrets` in the Compose file, such as `database-password`|
|[Release binary](installation.md#release-binary)|`/etc/adunata/adunata.env`, the unit `/etc/systemd/system/adunata.service`, the directory `/etc/systemd/system/adunata.service.d` with the changes from `systemctl edit` and every file that the settings name|`/etc/adunata/database-password` and `/etc/adunata/smtp-password`|

Settings can hold a secret as a plain value, see [Secrets](configuration.md#secrets). Protect such settings like a secret.

### Database

Adunata can keep running during the backup. The command writes the whole database as it was at one moment into the file `adunata.dump`, which only your user can read.

On NixOS and with the release binary:

```sh
(umask 077 && sudo -u postgres pg_dump --format=custom adunata > adunata.dump.new) && mv -f adunata.dump.new adunata.dump
```

With the container:

```sh
(umask 077 && docker compose exec -T postgres pg_dump --username=adunata --format=custom adunata > adunata.dump.new) && mv -f adunata.dump.new adunata.dump
```

The command replaces an existing `adunata.dump` only when the new backup is complete. Copy the file to another host.

Note the release of Adunata with each backup, because a restore needs that release or a newer one:

- On NixOS it is the revision of the input `adunata` in `flake.lock`.
- With the container it is the digest of the image that runs. The tag is not enough, because tags such as `latest` move on. This command prints the image with its digest:

  ```sh
  docker image inspect --format '{{index .RepoDigests 0}}' "$(docker compose images --quiet adunata)"
  ```

- With the release binary, `adunata --version` prints it.

## Restore

A restore takes the instance back to the moment of the backup:

- Every answer and every change since then is lost.
- Whatever someone deleted or revoked since then is back, including personal links.
- Mail that waited at the time of the backup goes out again once Adunata starts, even if Adunata had already sent it after the backup.

The steps keep the current database under the name `adunata_before_restore`, so a damaged backup costs no data.

### 1. Prepare the host

Use the release that wrote the backup. A newer release works too, within the limits that [Updates](installation.md#updates) names. An older release exits with [status 65](installation.md#commands). PostgreSQL must have the same major version as the one that wrote the backup or a newer one.

If the host still has its settings and secrets, keep them. If it runs another release than the one you want, select that release first. Otherwise a newer release migrates the restored database again:

- On NixOS, put the revision from the backup back into `flake.lock` and rebuild the system. An older release then stops with status 65 until the database is restored.
- With the container, set `image` in the Compose file to the image with the digest that you noted. Do not start Adunata yet.
- With the release binary, install only the file `adunata` from the archive of that release to `/usr/local/bin/adunata`.

On a new host, install that release and put the settings and secrets back:

- On NixOS, put the files with the secrets back first. Then build the system from the configuration in the backup with its `flake.lock`.
- With the container, put the Compose file and all files that belong to it back. Set `image` as above and do not start the services yet.
- With the release binary, follow the [installation guide](installation.md#release-binary) up to and including the commands that unpack and install the archive, but do not start the service. Those commands write example settings and empty password files. So put the settings and secrets from the backup back only after them, over these files. Then load the unit and create the database user, because the dump does not hold it. The last command asks for the password, which is the one in `/etc/adunata/database-password`:

  ```sh
  systemctl daemon-reload
  systemctl enable adunata
  sudo -u postgres createuser --pwprompt adunata
  ```

The NixOS module and the PostgreSQL image create the database user themselves.

### 2. Set the current database aside

This step stops Adunata, renames the current database and creates an empty one. A new host can have a database already, because the NixOS module and the PostgreSQL image create one. If the host has no database `adunata`, leave out the command with `ALTER DATABASE`.

On NixOS and with the release binary:

```sh
systemctl stop adunata
sudo -u postgres psql --command='ALTER DATABASE adunata RENAME TO adunata_before_restore'
sudo -u postgres createdb --owner=adunata adunata
```

With the container, where the loop waits until PostgreSQL has set itself up on a new host:

```sh
docker compose stop adunata
docker compose up --detach postgres
until docker compose exec -T postgres pg_isready --host=127.0.0.1; do sleep 1; done
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata RENAME TO adunata_before_restore'
docker compose exec -T postgres createdb --username=adunata adunata
```

### 3. Restore the database

The command restores everything or nothing. If it fails, the new database stays empty and you can run the command again, for example with another backup. It does not restore rights that you granted to other database users, such as one for monitoring. Grant them again afterwards.

On NixOS and with the release binary:

```sh
sudo -u postgres pg_restore --single-transaction --no-owner --no-privileges --role=adunata --dbname=adunata < adunata.dump
```

With the container:

```sh
docker compose exec -T postgres pg_restore --username=adunata --single-transaction --no-owner --no-privileges --dbname=adunata < adunata.dump
```

### 4. Start Adunata

The waiting mail goes out again from here on.

On NixOS and with the release binary:

```sh
systemctl start adunata
```

With the container:

```sh
docker compose up --detach adunata
```

Check the [health](installation.md#health) of the instance, sign in and look at the data.

If the backup turns out to be the wrong one, you can return to the old database. These commands delete the restored database and give the old one its name back. If you changed the release in step 1, select the previous one again before you start Adunata.

On NixOS and with the release binary:

```sh
systemctl stop adunata
sudo -u postgres dropdb adunata
sudo -u postgres psql --command='ALTER DATABASE adunata_before_restore RENAME TO adunata'
systemctl start adunata
```

With the container:

```sh
docker compose stop adunata
docker compose exec -T postgres dropdb --username=adunata adunata
docker compose exec -T postgres psql --username=adunata --dbname=postgres --command='ALTER DATABASE adunata_before_restore RENAME TO adunata'
docker compose up --detach adunata
```

### 5. Delete the old database

The old database still holds personal data. Delete it once the instance works, because the next restore needs its name as well.

On NixOS and with the release binary:

```sh
sudo -u postgres dropdb adunata_before_restore
```

With the container:

```sh
docker compose exec -T postgres dropdb --username=adunata adunata_before_restore
```
