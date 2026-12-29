# Configuration

Adunata reads its configuration from environment variables and, if the operator names one, from a configuration file. Seven settings can also change [while Adunata runs](#settings-in-the-database). Adunata checks every setting of the environment and the file before it opens a port or connects to the database. If any setting is missing or invalid, Adunata prints every problem at once and exits with status 78. `serve` also sets up its mail client from the mail server settings before it connects, and exits with status 78 if it cannot.

An empty variable counts as not set.

A release build never reads a file such as `.env`. Only a development build reads `.env.local` and `.env` in its working directory, below the configuration file.

## Settings

Each setting has a key in a table of the [configuration file](#configuration-file). Its variable is `ADNT_`, the table, `_` and the key, in upper case with each `-` replaced by `_`.

|Table|Key|Variable|Required|Default|Meaning|
|-|-|-|-|-|-|
|`http`|`public-url`|`ADNT_HTTP_PUBLIC_URL`|yes||The address that people open in the browser, such as `https://adunata.example.org`. Every link in a mail starts with it. Adunata refuses every change from another address, also a sign-in. HTTPS is recommended. The installation guide names [what follows from HTTP](installation.md#http-instead-of-https).|
|`http`|`listen-address`|`ADNT_HTTP_LISTEN_ADDRESS`|no|`127.0.0.1:8080`|The address and port on which Adunata accepts HTTP requests. Put a reverse proxy with HTTPS in front of it.|
|`http`|`trusted-proxies`|`ADNT_HTTP_TRUSTED_PROXIES`|no|`127.0.0.1/32,::1/128`|Networks in CIDR notation of the reverse proxies that Adunata trusts, comma-separated in a variable or as an array of strings in the file. For a request from such a network, Adunata takes the network address of the client from `X-Forwarded-For`. It needs that address to limit sign-in requests per client.|
|`database`|`url`|`ADNT_DATABASE_URL`|yes||The PostgreSQL connection, such as `postgres://adunata@db.example.org/adunata?sslmode=verify-full&sslrootcert=/etc/adunata/database-ca.crt`. Put the password in `ADNT_DATABASE_PASSWORD_FILE` or `ADNT_DATABASE_PASSWORD` instead of the URL. A password from either wins over a password in the URL. The parameter `sslmode` sets TLS to the database and takes `disable`, `allow`, `prefer`, `require`, `verify-ca` or `verify-full`. The default `prefer` encrypts without a check if the server offers TLS and connects in plain text otherwise. `allow` behaves like `disable`. `require` encrypts without a check. `verify-ca` checks the certificate against the [trust store](#certificate-authorities) and the authority in the file that `sslrootcert` names. `verify-full` also checks the host name and suits a database on another host. `sslrootcert` takes effect only with `verify-ca` or `verify-full`. If a server offers TLS with a broken setup, `sslmode=disable` restores plain text. A Unix socket stays plain under `prefer`. PostgreSQL offers no TLS on a socket, so `require` or stricter stops the start there. Adunata accepts only the parameters `sslmode`, `sslrootcert`, `host`, `hostaddr`, `port`, `dbname`, `user`, `password`, `application_name`, `options` and `statement-cache-capacity` with their aliases. It rejects every other parameter, such as the client certificate in `sslcert` and `sslkey`. It also rejects every variable whose name starts with `PGSSL`. Percent-encode `&`, `=` and `%` in a value, because Adunata would otherwise name a part of the value as a parameter.|
|`database`|`password`|`ADNT_DATABASE_PASSWORD`|no||The database password as a plain value. See [Secrets](#secrets).|
|`database`|`password-file`|`ADNT_DATABASE_PASSWORD_FILE`|no||Path to a file that holds the database password.|
|`smtp`|`host`|`ADNT_SMTP_HOST`|yes||Host name of the mail server that sends mail for Adunata.|
|`smtp`|`port`|`ADNT_SMTP_PORT`|no|`587`|Port of the mail server.|
|`smtp`|`encryption`|`ADNT_SMTP_ENCRYPTION`|no|`starttls`|How Adunata protects the connection to the mail server. `starttls` upgrades the connection and sends nothing if the server cannot upgrade. `tls` encrypts from the start, usually on port `465`. `none` sends without encryption and is meant for a mail server on the same host or for development.|
|`smtp`|`hello-name`|`ADNT_SMTP_HELLO_NAME`|no||The name that Adunata gives to the mail server in `EHLO`, which other mail software calls the HELO name. A domain name in ASCII, such as `adunata.example.org`, or an address literal, such as `[192.0.2.1]` or `[IPv6:2001:db8::1]`. Adunata sends an IPv6 address in its canonical form, so `[IPv6:2001:0DB8::0001]` arrives as `[IPv6:2001:db8::1]`. Write a domain name with other characters in its form with `xn--`. Without the setting, Adunata sends the host name of the system, which in a container is the container ID by default, or `[127.0.0.1]` if it cannot read the name. Set it when the mail server expects a fully qualified name or a certain domain, such as a relay that knows the sender by network address and not by a sign-in.|
|`smtp`|`username`|`ADNT_SMTP_USERNAME`|no||User name at the mail server. Adunata signs in only if a password is set as well, as a plain value or as a file.|
|`smtp`|`password`|`ADNT_SMTP_PASSWORD`|no||The password at the mail server as a plain value. See [Secrets](#secrets).|
|`smtp`|`password-file`|`ADNT_SMTP_PASSWORD_FILE`|no||Path to a file that holds the password at the mail server.|
|`mail`|`sender`|`ADNT_MAIL_SENDER`|yes||The sender of every mail, such as `Adunata <adunata@example.org>`. When `name` in `ensemble` is set, give the sender the name of the ensemble as its display name too, because no setting changes the sender.|
|`mail`|`retry-hours`|`ADNT_MAIL_RETRY_HOURS`|no|`24`|How many hours a mail waits for the mail server before Adunata marks it as failed, see [failed deliveries](#failed-deliveries). A whole number from 1 to 168.|
|`mail`|`confine`|`ADNT_MAIL_CONFINE`|no||Mail confinement. With `true`, Adunata delivers every mail to `confine-to` instead of its recipient, see [mail confinement](installation.md#mail-confinement). Takes `true` or `false`, as a boolean in the file. Only `serve --dev` accepts it. `serve` without `--dev` exits with status 78 when it is set, even to `false`.|
|`mail`|`confine-to`|`ADNT_MAIL_CONFINE_TO`|with `confine = true`||The mail address that receives every mail while confinement is on, such as `test@example.org`. Only `serve --dev` accepts it, like `confine`.|
|`localization`|`default-language`|`ADNT_LOCALIZATION_DEFAULT_LANGUAGE`|no|`en`|Language of the first organizer and of members that `grant-organizer` creates. It applies when Adunata creates the member and changes no existing one. Organizers choose the language of every other member. One of `de` or `en`. [Can change while Adunata runs.](#settings-in-the-database)|
|`localization`|`time-zone`|`ADNT_LOCALIZATION_TIME_ZONE`|yes||The time zone of the instance as an IANA name in the form `Area/City`, such as `Europe/Berlin`, or `UTC`. Adunata refuses other IANA names, such as `Etc/GMT-1`, `CET` and `Singapore`. Use `Asia/Singapore` for the last one. Adunata decides with it when a gathering begins and ends. It is the default of every time that organizers enter for a gathering, and pages and mails name the time zone of a gathering only when it differs from this one. Times of arrival and departure have no time zone and are the times on the wall at the place of the gathering.|
|`retention`|`comment-days`|`ADNT_RETENTION_COMMENT_DAYS`|no|`30`|Days after the last day of a gathering until Adunata deletes the comments of its responses and of the declines that asked members stored for it. `never` or a whole number from 0 to 4294967295 with at most 10 digits. [Can change while Adunata runs.](#settings-in-the-database)|
|`retention`|`response-days`|`ADNT_RETENTION_RESPONSE_DAYS`|no|`365`|Days after the last day of a gathering until Adunata deletes its invitations together with their responses, the declines that asked members stored for it, the record that a mail of a project named it and the old links to it that open a project it joined. The gathering itself stays, but organizers then see it without invitations. The same days after the last day of the last gathering of a project, cancelled ones counted, Adunata deletes the line-up of the project, its asked members, every link to it and its mails. The project with its gatherings stays, and a project without a gathering keeps all of it. Deleting a gathering can move that last day back, so the next run can delete the line-up at once. `never` or a whole number from 0 to 4294967295 with at most 10 digits. [Can change while Adunata runs.](#settings-in-the-database)|
|`legal`|`privacy-url`|`ADNT_LEGAL_PRIVACY_URL`|no||Address of the privacy notice. Every page and every mail links it. The [guide to personal data](personal-data.md) holds the facts for writing one. At most 2000 characters. [Can change while Adunata runs.](#settings-in-the-database)|
|`legal`|`imprint-url`|`ADNT_LEGAL_IMPRINT_URL`|no||Address of the imprint. Every page and every mail links it. At most 2000 characters. [Can change while Adunata runs.](#settings-in-the-database)|
|`contact`|`mail`|`ADNT_CONTACT_MAIL`|no||Contact mail address of the instance. Answers to a mail of Adunata go to this address. Use one that only organizers read and no mailing list of the members, because an answer can quote a personal link, which works without a password. Adunata refuses an address with characters outside ASCII before the at sign. The page of an invalid personal link shows it publicly, so anyone with a link to the instance can read it. [Can change while Adunata runs.](#settings-in-the-database)|
|`ensemble`|`name`|`ADNT_ENSEMBLE_NAME`|no||Name of the ensemble, at most 60 characters and without control characters such as a line break. Spaces at both ends are dropped. The header and the browser tab of every page show it in place of "Adunata", and every mail shows it above its content and in the subject of the sign-in mail. It is public. [Can change while Adunata runs.](#settings-in-the-database)|
|`bootstrap`|`organizer-mail`|`ADNT_BOOTSTRAP_ORGANIZER_MAIL`|no||Mail address of the first organizer, with at most 254 characters. Adunata also refuses an address to which mail delivery cannot send, such as one with more than 64 characters before the at sign. If the instance has no organizer at start-up, Adunata creates this member with the organizer role.|
|`bootstrap`|`organizer-first-name`|`ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME`|with the mail address||First name of the first organizer, with at most 100 characters and without control characters such as a tab or a line break. Spaces at both ends are dropped.|
|`bootstrap`|`organizer-last-name`|`ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME`|with the mail address||Last name of the first organizer, with at most 100 characters and without control characters such as a tab or a line break. Spaces at both ends are dropped.|

Adunata refuses a mail address with an invisible character, such as a zero width space from a copied text. It also refuses a typographic sign before the at sign, such as a curly quote. Type the address by hand if Adunata refuses one that looks right.

## Certificate authorities

Adunata checks the certificate of the mail server against the trust store of the host, such as `/etc/ssl/certs` on most distributions or `security.pki` on NixOS. It checks the certificate of the database there too if `sslmode` in the database URL is `verify-ca` or `verify-full`. To trust a private certificate authority, add it to that store and restart Adunata. For the database alone, `sslrootcert` in the URL adds the file of one authority to the store. The container image has no host store and brings the CA bundle of nixpkgs instead.

Two variables of OpenSSL change where Adunata looks. They are the only settings without the prefix `ADNT_`, have no key in the configuration file and are not checked at start-up.

|Variable|Meaning|
|-|-|
|`SSL_CERT_FILE`|Path to a file with certificate authorities in PEM format. The container image sets it to its own bundle.|
|`SSL_CERT_DIR`|Directories with certificate authorities in PEM format, separated by `:`.|

If either is set, Adunata ignores the store of the host and trusts only the authorities in the file and the directories that are set. The container image keeps its own `SSL_CERT_FILE` unless you set it, so `SSL_CERT_DIR` alone adds to the bundle of the image. To trust only your own authorities in the container, set `SSL_CERT_FILE`. A bundle of your own needs the public authorities too if the mail server or the database uses one of them.

If deliveries fail and the log shows `mail delivery failed` with `failure` set to `encryption`, the mail server offered no encryption or Adunata did not trust its certificate. Check that the host has a trust store, that it contains the authority of the mail server and that `SSL_CERT_FILE` and `SSL_CERT_DIR` point to existing files. If Adunata exits at start-up and the log shows `database is not ready` with a certificate error, check the same for the authority of the database or the file in `sslrootcert`.

## Failed deliveries

When a delivery fails, Adunata tries again after 10 seconds and doubles the pause each time up to one hour. A mail waits as many hours as `retry-hours` in the [settings](#settings) says. The hours count from the moment Adunata queued the mail, also while Adunata does not run. The last attempt happens at the end of these hours. If it fails, Adunata marks the mail as failed and deletes its recipient and its content. A mail whose hours passed while Adunata did not run gets one attempt at the next start, and any failure of that attempt is final, also a wrong password, an untrusted certificate or a rate limit. After a long stop, check that the mail server accepts mail from this instance before you start Adunata. A higher `retry-hours`, up to 168, gives mails that waited less than that more attempts.

A sign-in mail waits no longer than its link works, which is one hour from the request. After that Adunata makes no further attempt. It marks the mail as failed and deletes its recipient and its content as soon as older mail that is due has had its attempt. If the link expired while Adunata did not run, the mail gets no attempt at the next start. A higher `retry-hours` does not change this. The organizer requests a new link.

The last part of this hour has no attempt, because the next pause would end after it. When every attempt fails at once, the last one happens about 43 minutes after the request. If the mail server works again only after that, the sign-in mail does not go out, although its link still works.

A sign-in mail that an earlier release queued without an expiry waits as long as `retry-hours` says and can arrive after its link expired. This concerns mail that waited during the update and mail from a backup of such a release. If you [return to such a release](installation.md#return-to-an-older-release), it ignores the expiry of every waiting sign-in mail, so all of them wait as long as `retry-hours` says.

Once the mail server works again, a waiting mail can take up to one more hour. A sign-in mail can expire in that time. A restart of Adunata does not bring its next attempt forward.

Until its wait ends, every reply of the mail server keeps the mail waiting, also a refusal. Only a mail that Adunata itself cannot build and a sign-in mail whose link expired fail earlier than `retry-hours` says.

The log names each failed attempt with the outbox entry in `outbox_id`, the number of the attempt in `attempt` and the kind of failure in `failure`. It also names a mail that expired. Its `failure` is `expired`, and its `attempt` is the number of attempts whose result Adunata stored, which is 0 if there was none.

|Message|Level|Meaning|
|-|-|-|
|`mail delivery failed`|`WARN`|Adunata tries again, unless the mail expires first.|
|`mail failed for good`|`ERROR`|Adunata marked the mail as failed and does not try again.|

When the mail server refuses a mail, `failure` holds the reply code, such as `permanent rejection 535`. The code 535 usually means a wrong user name or password at the mail server. A code such as 550 or 553 can concern the recipient or the sender. The log of the mail server tells which one. The kind `expired` is no refusal. It means that the link of a sign-in mail expired before Adunata stored that the mail server had accepted the mail. The entries before it with the same `outbox_id` name the cause, if an attempt failed. The mail server may still have accepted the mail in two cases. An attempt broke off without a reply, such as one with the `failure` `timeout`, or Adunata stopped or lost the database during an attempt and could not store its result. The log of the mail server tells whether it accepted the mail.

If `mail delivery failed` has the `failure` `expired`, Adunata could not mark the expired mail as failed in the database. It does not send the mail any more and only tries again to mark it.

An entry with `expired` and the `attempt` 0 means that Adunata stored no result of an attempt before the link expired. Usually there was no attempt, because Adunata did not run in that hour, other mail held up the outbox or the clocks disagree. An attempt whose result Adunata could not store does not count either. Adunata sets the expiry by the clock of its host and checks it by the clock of the database. If the clock of the database is an hour or more ahead, every sign-in mail expires at once and nobody can sign in by mail. A smaller difference shortens or extends the time for delivery. Keep the clocks of both hosts synchronised.

## Configuration file

Name a file in TOML with the option `--config <path>` or the variable `ADNT_CONFIG_FILE`. The option wins over the variable. Without either, or with an empty value, Adunata reads no file. It never looks for a file on its own.

The file holds the tables and keys of the [settings](#settings) and nothing else. A key accepts only the spelling in the table, so `public_url` in `[http]` is an unknown key. A key takes a string or a whole number. `trusted-proxies` also takes a non-empty array of strings. `confine` takes a string or a boolean. `password` and `username` take only a string, because TOML would read a bare `0x1F` or `1_000` as a number and Adunata would sign in with its decimal text. An empty string counts as not set.

Adunata takes each setting from the first of these sources that sets it:

1. the environment
2. the configuration file
3. the database, for the [seven settings that can live there](#settings-in-the-database)
4. the default in the table of settings

Adunata refuses to start when the file cannot be read or parsed. It then reports only that problem, with the line and the column of a parse error but never the content of the line. An unknown table or key and a value of the wrong type stop the start as well. Their message names the file and the key, such as `smtp.port`, but not the value. Adunata reports a value of the right type that it rejects, such as `port = 99999`, under the name of its variable, such as `ADNT_SMTP_PORT`.

In the environment, a variable whose name starts with `ADNT_` and that Adunata does not read stops nothing. Every command logs one warning that names the variable, never its value. It goes on as if the variable were not set. A misspelled or removed setting therefore comes from the next source in the list above, which is the configuration file, the database or the default.

A file with a secret or with the personal data of the first organizer belongs to the user that runs Adunata, with mode `0600`. On NixOS the file that `services.adunata.configFile` names may belong to root. Keep a file under version control free of both. Use `password-file` keys there and leave out the table `bootstrap`. On NixOS name password files in the `passwordFile` options of the module instead of `password-file` keys, see [NixOS](installation.md#nixos).

## Settings in the database

These settings can change without a restart: `ensemble.name`, `contact.mail`, `legal.privacy-url`, `legal.imprint-url`, `localization.default-language`, `retention.comment-days` and `retention.response-days`. Organizers change them on the page "Settings". Operators change them with the command `adunata config`. Both store the value in the database, and the running server uses it from the next request, the next mail and the next deletion on.

A value in the environment or the configuration file wins over the database and locks the setting. The page then shows it without a way to change it, and the command refuses to change it. To hand a setting over to the organizers, remove it from the environment and the file and restart Adunata.

|Command|Effect|
|-|-|
|`adunata config --list`|Prints each setting with its value and its source, separated by tabs. The source is `environment`, `configuration file`, `database` or `default`. A line break or a tab in a value appears as a space, and line breaks at its end are left out.|
|`adunata config retention.comment-days`|Prints the value that applies as one line, or nothing without a value. A line break or a tab in a value appears as a space, and line breaks at its end are left out.|
|`adunata config retention.comment-days 90`|Stores the value in the database. Put `--` before a value that starts with a dash, as in `adunata config ensemble.name -- "-Choir"`.|
|`adunata config --unset retention.comment-days`|Removes the value from the database, so the default applies again.|

The command reads every setting but changes only the seven above. It never prints a password. For `database.password` and `smtp.password` it prints only `set` or `not set`, and it masks a password in `database.url`. It asks no question before a shorter retention period, and the next deletion within an hour then deletes data that has expired. The [installation guide](installation.md#read-and-change-settings) says how to run it for each way of installing and which status it exits with.

If a value in the database is invalid and neither the environment nor the configuration file sets that setting, `serve` exits with status 65 and names the setting. Repair it with `adunata config`, which can store or remove a value even then. The installation guide gives the [calls that work while the server is down](installation.md#change-a-setting-while-the-server-is-down). While a server already runs, only the setting with the invalid value keeps its last value, and Adunata deletes no gathering data that has expired until you repair it. An invalid value of a locked setting has no effect, so the server starts and deletes expired data as usual. The command cannot repair it while the setting is locked. Once you remove the lock, the value applies and stops the next start.

## Secrets

Adunata takes each secret either as a plain value, such as `ADNT_SMTP_PASSWORD`, or from a file whose path the matching `_FILE` setting names. Both forms work in the environment and in the configuration file. A secret comes from the first source that sets either form, so a plain value in the environment wins over a `password-file` in the configuration file. One source must not set both forms of the same secret. Adunata then refuses to start and names both settings.

Prefer the `_FILE` settings. A plain value in the environment is visible to other processes of the same user and to `docker inspect`. In a systemd unit, every local user can read it through `systemctl show`. A secret file keeps the value out of all of them, and Adunata never needs a secret in its command line.

Adunata removes trailing line breaks from the file content. A file that is empty after that counts as not set, so Adunata then signs in neither to the database nor to the mail server with a password. It does not look for the secret in a later source then.

A relative path in a `_FILE` setting resolves against the working directory. If Adunata cannot read a secret file, it names the variable and the path in its message. It never prints a secret value.

## Example

In the environment:

```sh
ADNT_HTTP_PUBLIC_URL=https://adunata.example.org
ADNT_DATABASE_URL=postgres://adunata@localhost/adunata
ADNT_DATABASE_PASSWORD_FILE=/run/secrets/adunata-database
ADNT_SMTP_HOST=mail.example.org
ADNT_SMTP_USERNAME=adunata@example.org
ADNT_SMTP_PASSWORD_FILE=/run/secrets/adunata-smtp
ADNT_MAIL_SENDER="Adunata <adunata@example.org>"
ADNT_LOCALIZATION_TIME_ZONE=Europe/Berlin
ADNT_BOOTSTRAP_ORGANIZER_MAIL=organizer@example.org
ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME=Ada
ADNT_BOOTSTRAP_ORGANIZER_LAST_NAME=Lovelace
```

The same settings in a configuration file, started with `adunata serve --config /etc/adunata/adunata.toml`:

```toml
[http]
public-url = "https://adunata.example.org"

[database]
url = "postgres://adunata@localhost/adunata"
password-file = "/run/secrets/adunata-database"

[smtp]
host = "mail.example.org"
username = "adunata@example.org"
password-file = "/run/secrets/adunata-smtp"

[mail]
sender = "Adunata <adunata@example.org>"

[localization]
time-zone = "Europe/Berlin"

[bootstrap]
organizer-mail = "organizer@example.org"
organizer-first-name = "Ada"
organizer-last-name = "Lovelace"
```
