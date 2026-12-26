# Spec Delta

## ADDED Requirements

### Requirement: Documented reverse proxy
The installation guide SHALL give one complete example of a reverse proxy that serves HTTPS, passes the network address of the client in `X-Forwarded-For` and sets `Strict-Transport-Security`. It SHALL say that Adunata does not set `Strict-Transport-Security`. The example SHALL leave the `Content-Security-Policy` of Adunata as it is.

#### Scenario: Response through the example proxy
- **WHEN** a client requests `/` over HTTPS through a proxy with the configuration of the guide
- **THEN** the response has status 200, one header `Strict-Transport-Security` with a `max-age` and exactly the `Content-Security-Policy` header that Adunata sent, apart from the value of the nonce

#### Scenario: Clients behind the example proxy
- **WHEN** one network address has used up its limit of sign-in requests through the example proxy and an organizer requests a sign-in link through it from another network address
- **THEN** Adunata sends the link to the organizer

#### Scenario: Forwarded address missing
- **WHEN** an operator reads the part about the reverse proxy
- **THEN** it says that all clients share the limit of 20 sign-in requests per hour when the proxy passes no `X-Forwarded-For` or when `ADNT_HTTP_TRUSTED_PROXIES` does not name the proxy

### Requirement: Documented database for the release binary
The installation guide SHALL give the commands that create the database and its user for the release binary before the step that starts the service. The user SHALL own the database, and its password SHALL be the one in `/etc/adunata/database-password`.

#### Scenario: First start on the created database
- **WHEN** an operator runs the commands of the guide on a PostgreSQL that asks for a password and has neither the database nor the user, and then starts the service
- **THEN** Adunata signs in to the database with the password, migrates it and reports ready

### Requirement: Documented commands for each installation method
The installation guide SHALL give a complete command for `grant-organizer` and for `config` for NixOS, the container and the release binary. For each method it SHALL cover a running service and a service that is down. Each command SHALL use the settings and the passwords of the service. The checks of the project SHALL run the commands as the guide holds them.

#### Scenario: Grant the role while the service runs
- **WHEN** an operator runs the command of the guide for `grant-organizer` for their installation method while the service runs
- **THEN** it exits with status 0, the member is an active organizer and the service keeps running

#### Scenario: Read the settings while the service runs
- **WHEN** an operator runs the command of the guide for `config --list` for their installation method while the service runs
- **THEN** it exits with status 0 and prints the values that the service uses

#### Scenario: Grant the role while the service is down
- **WHEN** the service is stopped on a database that its release has migrated, and an operator runs `grant-organizer` as the guide describes for a service that is down
- **THEN** the member is an active organizer

#### Scenario: Repair a setting that stops the start
- **WHEN** an invalid `retention.comment-days` in the database stops the start with status 65, and an operator runs the command of the guide that removes the value and starts the service again
- **THEN** Adunata reports ready

#### Scenario: Password on the host of the release binary
- **WHEN** an operator with the release binary runs a command of the guide against a database that asks for a password
- **THEN** the command connects with the password from `/etc/adunata/database-password`, which stays readable for root only, and no password appears in the arguments of a process

#### Scenario: Command of the guide missing from the checks
- **WHEN** a contributor removes or renames a command of the guide that the checks run
- **THEN** the installation test fails and names the command that it did not find

#### Scenario: Change to the guide alone
- **WHEN** a pull request that is ready for review changes only `docs/operating/installation.md`
- **THEN** CI runs the installation test

### Requirement: Documented connection to PostgreSQL
The installation guide SHALL say that Adunata needs a direct connection to PostgreSQL or a connection pooler that keeps one session of PostgreSQL for each connection of a client. It SHALL say that a pooler in transaction or statement mode does not work, give the reason and say that no pooler is tested.

#### Scenario: Read about poolers
- **WHEN** an operator who plans a connection pooler reads the start of the installation guide
- **THEN** it recommends the direct connection, names the modes that do not work and says that `serve` holds a lock of its session while it migrates

### Requirement: Documented release on NixOS
The example for NixOS in the installation guide SHALL name the tag of a release in the input of the flake. The guide SHALL say why the input does not follow `main` and how an operator moves to the next release.

#### Scenario: Update of the flake
- **WHEN** an operator with the input of the example runs `nix flake update`
- **THEN** the input `adunata` stays on the release that the tag names

#### Scenario: Move to the next release
- **WHEN** an operator reads the part about NixOS
- **THEN** it says to put the tag of the next release into the input and to rebuild the system, and it links to the list of releases
