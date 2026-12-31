# service-operation Specification

## Purpose

Lets operators install, start, update, monitor and stop an Adunata instance on their own server without knowing its internals.

## Requirements

### Requirement: Supported installation methods
Adunata SHALL be installable as a NixOS module, as an OCI image and as a release binary for Linux with glibc 2.34 or newer. The OCI image and the release binary SHALL exist for `x86_64` and `aarch64`. Each method SHALL run Adunata built from the same source. The container image and the release binary SHALL contain the same binary. No method SHALL need a runtime other than PostgreSQL and a mail server. Besides them, the release binary SHALL need only glibc and libgcc_s of the distribution.

#### Scenario: Install on NixOS
- **WHEN** an operator enables the Adunata module in a NixOS configuration and points it at a database and a mail server
- **THEN** the system runs Adunata as a systemd service that starts on boot

#### Scenario: Install as container
- **WHEN** an operator runs the published OCI image with a valid configuration
- **THEN** Adunata starts and serves the browser client and the API on the configured port

#### Scenario: Install from release binary
- **WHEN** an operator installs the release binary with the example systemd unit and a valid configuration
- **THEN** Adunata starts as a systemd service

#### Scenario: Pull a release on arm64
- **WHEN** an operator pulls the image of a release on a `linux/arm64` host
- **THEN** the container runtime receives the image for `linux/arm64`

#### Scenario: Release archive for arm64
- **WHEN** an operator downloads the release archive for `aarch64-linux`
- **THEN** it holds a binary for `aarch64` with the same files as the archive for `x86_64-linux`

### Requirement: Single service serves client and API
Adunata SHALL serve the browser client and its API from one process on one port.

#### Scenario: Open the client
- **WHEN** a browser requests the root path of a running instance
- **THEN** Adunata responds with the browser client

#### Scenario: Call the API
- **WHEN** the browser client calls the API on the same instance
- **THEN** the same process answers the request

### Requirement: Database migration on start
Adunata SHALL bring the database schema to the version it expects before it accepts requests. It SHALL apply all pending migrations of a start together or none of them. It SHALL refuse to start if a migration fails. If the database does not confirm the commit of the migrations, it SHALL refuse to start with a message that leaves the outcome open. Only the command `serve` SHALL apply migrations.

#### Scenario: Start against an empty database
- **WHEN** Adunata starts against an empty PostgreSQL database
- **THEN** it creates the schema and then accepts requests

#### Scenario: Start after an update
- **WHEN** an operator starts a newer release against the database of an older release
- **THEN** Adunata applies the pending migrations and then accepts requests

#### Scenario: Later migration of an update fails
- **WHEN** a start has two pending migrations, the first succeeds and the second fails
- **THEN** Adunata does not start, and the schema, the data and the history of applied migrations are as before the start

#### Scenario: Connection lost during an update
- **WHEN** a start has two pending migrations and the connection to the database breaks off during the second
- **THEN** the schema, the data and the history of applied migrations are as before the start

#### Scenario: Connection lost during the commit
- **WHEN** the migrations of a start have run and the connection to the database breaks off before the database confirms their commit
- **THEN** Adunata exits with status 75 and a message that says that the database holds either all of the migrations or none and asks to start this release again, and it does not claim that a migration failed

#### Scenario: Connection stops answering after an error of the commit
- **WHEN** the database answers the commit of the migrations with an error and the connection then stays silent
- **THEN** Adunata waits at most five seconds for an answer and then exits as after a connection that is lost during the commit

#### Scenario: Database refuses the commit
- **WHEN** the migrations of a start have run, the database answers their commit with an error and the connection stays usable
- **THEN** Adunata does not start and logs that a migration failed without a warning about a missing transaction, and the schema, the data and the history of applied migrations are as before the start

#### Scenario: Migration fails on an empty database
- **WHEN** a migration fails while Adunata starts against an empty database
- **THEN** the database stays empty and holds no table for the history of migrations

#### Scenario: Older release after a failed migration
- **WHEN** a migration of an update has failed and the operator starts the release that ran before
- **THEN** that release starts on the database without a restore

#### Scenario: Two instances start at the same time
- **WHEN** two instances of the same release start at the same time against a database with pending migrations
- **THEN** each migration is applied once and both instances start

### Requirement: Start on the schema of a newer release
Adunata SHALL start on a schema that a newer release migrated as long as its newest migration is not below the oldest schema version that the database holds, and SHALL then ignore the applied migrations that it does not know. It SHALL refuse to start if its newest migration is below that version. An unfinished migration SHALL stop the start even if the release does not know it.

#### Scenario: Start after a downgrade
- **WHEN** a newer release has applied migrations that leave the oldest schema version as it was, and an operator starts the older release that ran before
- **THEN** Adunata accepts requests and leaves the schema and the history of applied migrations unchanged
- **AND** the log holds one warning that names the newest applied version and the newest version that the release supports

#### Scenario: Start after a downgrade below the oldest schema version
- **WHEN** a newer release has applied a migration that raised the oldest schema version above the newest migration of an older release, and an operator starts that older release
- **THEN** Adunata exits with status 65 and a message that names the oldest schema version and the newest version that the release supports, and leaves the database unchanged

#### Scenario: Newer release again after a downgrade
- **WHEN** an older release has run on the schema of a newer release and an operator starts the newer release again
- **THEN** the newer release applies no migration a second time and accepts requests

#### Scenario: Older release waits for a newer one
- **WHEN** an older release starts while a newer one applies its migrations, and these succeed and leave the oldest schema version as it was
- **THEN** the older release starts once the newer one has finished its migrations

#### Scenario: Older release waits for a newer one that ends its support
- **WHEN** an older release starts while a newer one applies its migrations, and these succeed and raise the oldest schema version above the newest migration of the older release
- **THEN** the older release exits with status 65 and the message for a downgrade below the oldest schema version

### Requirement: Health reporting
Adunata SHALL report on a health endpoint whether it is ready to serve requests. The response SHALL contain no personal data and no configuration values.

#### Scenario: Healthy instance
- **WHEN** a monitor requests the health endpoint while the database is reachable
- **THEN** Adunata responds with a success status

#### Scenario: Database unreachable
- **WHEN** a monitor requests the health endpoint while the database is unreachable
- **THEN** Adunata responds with a failure status that names the database as the cause

### Requirement: Graceful shutdown
Adunata SHALL finish requests in progress before it exits on a termination signal. It SHALL stop accepting new requests once the signal arrives.

#### Scenario: Stop during a request
- **WHEN** the service manager sends a termination signal while a request is in progress
- **THEN** Adunata completes that request and then exits with status zero

### Requirement: Logs for operators
Adunata SHALL write its logs to standard output in a structured format. Logs SHALL contain no secrets, no invitation links and no message bodies. Local mode SHALL be the only exception. It SHALL add sign-in links with their secrets to the logs, as the capability local-mode describes, and nothing else.

#### Scenario: Log a failed mail delivery
- **WHEN** a mail delivery fails
- **THEN** the log entry names the failure and the outbox entry but not the recipient's address or the message text

#### Scenario: Sign-in link outside development mode
- **WHEN** Adunata sends a sign-in link while local mode is off
- **THEN** no log entry contains the link or its secret

### Requirement: Third-party notices served by the instance
A running instance SHALL serve its third-party notices without authentication. `/licenses.txt` SHALL be UTF-8 plain text with the license text and copyright notices of every third-party crate compiled into the server, of every third-party package in the browser client and of third-party code copied into the repository. `/licenses-rust.html` SHALL hold the copyright notices of the Rust standard library, and `/licenses.txt` SHALL name it.

#### Scenario: Read the notices of an instance
- **WHEN** anyone requests `/licenses.txt` from a running instance
- **THEN** Adunata responds with `text/plain; charset=utf-8` and a file that names each third-party crate and client package with its version, license text and copyright notices

#### Scenario: Notices of the Rust standard library
- **WHEN** anyone requests `/licenses-rust.html` from a running instance
- **THEN** Adunata responds with the copyright notices of the Rust standard library that the binary was built with, including its own third-party dependencies

#### Scenario: Notices match the build
- **WHEN** a dependency is added to the server or to the client
- **THEN** the next build of the binary serves notices that contain it

#### Scenario: Code that reaches the browser outside the JavaScript bundle
- **WHEN** a package reaches the browser only through the stylesheet, such as Tailwind CSS
- **THEN** the notices contain its license text and copyright notice

#### Scenario: Copied code
- **WHEN** a running instance serves its notices
- **THEN** they contain the source, version, license text and copyright notice of each piece of third-party code copied into the repository, such as the UI components and the stylesheet from shadcn

#### Scenario: The client points to the notices
- **WHEN** a browser loads the client
- **THEN** its HTML document links `/licenses.txt` as its license

### Requirement: Third-party notices in the release archive
The release archive SHALL contain the same notice files next to `LICENSE`.

#### Scenario: Unpack the release archive
- **WHEN** an operator unpacks the release archive
- **THEN** it contains `licenses.txt` and `licenses-rust.html` with the same content the binary serves

### Requirement: Third-party notices in the OCI image
The OCI image SHALL contain the license text of Adunata, the notices of the binary and, for each package from nixpkgs in its runtime closure, the license text and a reference to the exact source the package was built from.

#### Scenario: Inspect the image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** they find the notices of the binary and an entry for each package from nixpkgs in the image, such as glibc and the CA bundle, with its license text and source reference

#### Scenario: License of Adunata in the image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** it holds the file `LICENSE` with the same content as `LICENSE` in the release archive

### Requirement: Exit status of a failed start
The commands `serve` and `grant-organizer` SHALL exit with 78 when the configuration is invalid, with 65 when the data in the database does not fit this build and with 75 when the connection to the database fails for a temporary reason. Wrong arguments SHALL exit with 2 and every other failure with 1. The log SHALL name the cause.

#### Scenario: Invalid configuration
- **WHEN** Adunata starts with a required setting missing
- **THEN** it exits with status 78 before it touches the database

#### Scenario: Development mode outside localhost
- **WHEN** an operator starts `serve --local` with a public URL that is not on localhost
- **THEN** Adunata exits with status 78

#### Scenario: Wrong arguments
- **WHEN** an operator runs `adunata` with an unknown command
- **THEN** it exits with status 2

#### Scenario: Applied migration changed
- **WHEN** Adunata starts against a database that holds an applied migration which the build has with other content
- **THEN** it exits with status 65

#### Scenario: Applied migration unknown to the build
- **WHEN** Adunata starts against a database that holds an applied migration which the build does not have, and the newest migration of the build is not below the oldest schema version
- **THEN** Adunata accepts requests

#### Scenario: Unfinished migration unknown to the build
- **WHEN** Adunata starts against a database whose history marks a migration as unfinished which the build does not have
- **THEN** it exits with status 65 and leaves the database unchanged

#### Scenario: Migration fails on the data
- **WHEN** a pending migration fails because the data or the schema in the database violates one of its statements
- **THEN** Adunata exits with status 65

#### Scenario: Migration lacks a privilege
- **WHEN** a pending migration fails because the database user lacks a privilege
- **THEN** Adunata exits with status 1

#### Scenario: Database unreachable
- **WHEN** Adunata starts while no database answers at the configured address within the timeout
- **THEN** it exits with status 75

#### Scenario: Connection lost during a migration
- **WHEN** the connection to the database breaks off or the database shuts down while a migration runs
- **THEN** Adunata exits with status 75

#### Scenario: Database rejects the credentials
- **WHEN** the database rejects the password or the database does not exist
- **THEN** Adunata exits with status 1

#### Scenario: Listen address in use
- **WHEN** another process already listens on the configured listen address
- **THEN** Adunata exits with status 1 and a message that names the address

### Requirement: Restart after a failed start
The NixOS module and the example systemd unit SHALL restart Adunata after a failure, except after status 65 or 78. An operator SHALL be able to override that policy.

#### Scenario: Temporary failure
- **WHEN** the service exits with status 75
- **THEN** systemd starts it again after five seconds

#### Scenario: Failure that a restart cannot cure
- **WHEN** the service exits with status 65 or 78
- **THEN** systemd leaves it stopped

### Requirement: Image per commit
Every push to `main` that builds Adunata and passes all checks SHALL publish the OCI image for `linux/amd64` and `linux/arm64` as an index under the tag `sha-<commit>`, with the commit as the annotation `org.opencontainers.image.revision`. A push that changes only planning artifacts under `openspec/` builds nothing and SHALL get no index. Anyone SHALL be able to pull the index without credentials.

#### Scenario: Pull a specific commit
- **WHEN** an operator pulls `sha-<commit>` for a commit on `main` that built Adunata and passed its checks
- **THEN** the container runtime receives the image built from that commit for the architecture of the host

#### Scenario: Planning-only commit
- **WHEN** a commit that changes only files under `openspec/` lands on `main`
- **THEN** no index `sha-<commit>` exists for it

### Requirement: Nightly image
The tag `nightly` SHALL point to the index of the newest commit on `main` that has an index `sha-<commit>`.

#### Scenario: Pull nightly
- **WHEN** an operator pulls `ghcr.io/kammerchor-wernigerode/adunata:nightly` on a `linux/arm64` or `linux/amd64` host without signing in to the registry
- **THEN** the container runtime receives the image for the architecture of the host

#### Scenario: Failed checks
- **WHEN** a check fails for a push to `main`
- **THEN** the tag `nightly` keeps pointing to the newest commit on `main` that has an index

#### Scenario: Later commit without a build
- **WHEN** a commit that changes only `openspec/` lands on `main` while the checks of the commit before it, which builds Adunata, still run
- **THEN** the tag `nightly` moves to the commit before it once that commit has its index, unless a newer commit on `main` has an index by then

#### Scenario: Older run finishes late
- **WHEN** the checks of a commit pass after the checks of a newer commit on `main` passed
- **THEN** the tag `nightly` stays on the newer commit

### Requirement: Releases
A release SHALL publish, under the version of the project, exactly the image and the archives that passed every check for its commit, without building them again. It SHALL attach the archives of both architectures and the SBOM of each archive with their SHA-256 checksums. Its version SHALL be the same in its tag, in the tags and the annotation `org.opencontainers.image.version` of its image and in the output of `adunata --version`.

#### Scenario: Version of a release
- **WHEN** an operator installs the release `v1.2.0` and runs `adunata --version`
- **THEN** the command prints version `1.2.0`

#### Scenario: Checksums of a release
- **WHEN** an operator downloads the archives of a release
- **THEN** the release holds a file `SHA256SUMS` with the SHA-256 checksum of each archive and of the SBOM of each archive

#### Scenario: Tag does not match the version
- **WHEN** someone pushes the tag `v1.2.0` on a commit whose project version is not `1.2.0`
- **THEN** nothing is published and the release workflow names the mismatch

#### Scenario: Tag on a commit that does not raise the version
- **WHEN** someone pushes a tag on a commit whose version is not higher than the version of its first parent
- **THEN** nothing is published and the release workflow names the reason

#### Scenario: Tag outside main
- **WHEN** someone pushes a tag on a commit that is not on `main`
- **THEN** nothing is published and the release workflow names the reason

#### Scenario: Tag on a commit without passed checks
- **WHEN** someone pushes a tag on a commit for which no run of all checks passed
- **THEN** nothing is published and the release workflow names the missing run

#### Scenario: Artifacts expired
- **WHEN** someone pushes a tag on a commit whose verified archives are no longer kept
- **THEN** nothing is published and the release workflow says that a new commit that raises the version is needed

### Requirement: Tag latest
The tag `latest` SHALL name the release with the highest SemVer precedence among all releases without a pre-release part. The first such release SHALL create it.

#### Scenario: First stable release
- **WHEN** the first release without a pre-release part is published
- **THEN** `latest` names it

#### Scenario: Newer stable release
- **WHEN** `latest` names `1.2.0` and the release `1.3.0` is published
- **THEN** `latest` names `1.3.0`

#### Scenario: Older stable release
- **WHEN** `latest` names `1.2.0` and someone pushes the tag `v1.1.0` on the commit of `main` that raised the version to `1.1.0` and whose verified archives are still kept
- **THEN** the release `1.1.0` is published and the release workflow says that `latest` stays on `1.2.0`

#### Scenario: Pre-release
- **WHEN** a release has the version `1.3.0-rc.1`
- **THEN** its image is published as `1.3.0-rc.1` and `latest` stays where it was

### Requirement: Healthcheck command
The command `healthcheck` SHALL ask the instance on the configured listen address for its readiness through the health endpoint and replace an unspecified address by the loopback address of the same family. It SHALL exit with 0 when the instance reports ready and with 1 in every other case, including an invalid configuration and no answer within ten seconds. It SHALL read the same settings as `serve`.

#### Scenario: Ready instance
- **WHEN** an operator runs `adunata healthcheck` with the settings of an instance that reports ready
- **THEN** the command exits with status 0

#### Scenario: Database unreachable
- **WHEN** the instance reports that the database is unavailable
- **THEN** the command exits with status 1

#### Scenario: No instance listening
- **WHEN** no instance listens on the configured address
- **THEN** the command exits with status 1

#### Scenario: No answer in time
- **WHEN** the instance accepts the connection but sends no answer within ten seconds
- **THEN** the command exits with status 1

#### Scenario: Invalid configuration
- **WHEN** the settings miss a required value
- **THEN** the command exits with status 1

#### Scenario: Listen address on all IPv4 interfaces
- **WHEN** the listen address is `0.0.0.0:8080`
- **THEN** the command asks `127.0.0.1:8080`

#### Scenario: Listen address on all IPv6 interfaces
- **WHEN** the listen address is `[::]:8080`
- **THEN** the command asks `[::1]:8080`

### Requirement: Output of the healthcheck
When the command `healthcheck` fails, it SHALL write one line that names the cause, such as the status of the answer, a failed connection, a timeout or an invalid setting. It SHALL never print the body of the answer or the value of a setting.

#### Scenario: Instance not ready
- **WHEN** the instance answers with status 503
- **THEN** the command writes a line that names status 503 and nothing from the body

### Requirement: Healthcheck left to the operator
The OCI image SHALL declare no healthcheck. The operating documentation SHALL show how an operator runs the command `healthcheck` as the healthcheck of Docker Compose and of Podman.

#### Scenario: Inspect the image
- **WHEN** an operator inspects the config of the published image
- **THEN** it holds no healthcheck

### Requirement: Warning while mail is confined
`serve` SHALL log a warning at start while mail confinement is on, before it accepts requests. The warning SHALL say that every mail goes to the redirect address. It SHALL not hold the redirect address.

#### Scenario: Start with confinement on
- **WHEN** an operator starts `serve --dev` with `ADNT_MAIL_CONFINE=true` and `ADNT_MAIL_CONFINE_TO=test@example.org`
- **THEN** the log holds one entry at level warning that says mail confinement is on, and no log entry holds `test@example.org`

#### Scenario: Start with confinement off
- **WHEN** an operator starts `serve --dev` without the confinement settings
- **THEN** the log holds no warning about mail confinement

### Requirement: Content Security Policy
Every response of Adunata SHALL carry a `Content-Security-Policy` that admits scripts, styles, fonts and data only from Adunata and forbids framing by any site. No response SHALL leave Adunata with a policy that a route set on its own.

#### Scenario: API response
- **WHEN** a client requests `/api/catalogs/de`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Asset of the client
- **WHEN** a browser requests `/licenses.txt` or a script, style or font of the client
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Route with a weaker policy of its own
- **WHEN** a route behind the layer for the security headers answers with `Content-Security-Policy: default-src *`
- **THEN** the response leaves with `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

#### Scenario: Route that writes a nonce into its own policy
- **WHEN** a route behind the layer for the security headers answers with `Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-abc'; frame-ancestors 'none'`
- **THEN** the response leaves with `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`

### Requirement: Nonce of the entry page
The entry page, which Adunata serves at `/`, at `/index.html` and at every other path whose last segment has no dot and that no file or API route answers, SHALL also admit style elements carrying a nonce, which SHALL be new for each response and SHALL come from the random generator of the operating system. The policy SHALL admit no other inline style. The entry page SHALL carry `Cache-Control: no-cache` when it answers with status 200.

#### Scenario: Entry page
- **WHEN** a browser requests `/`, `/index.html` or a client route such as `/gatherings/42`
- **THEN** the response carries `Content-Security-Policy: default-src 'self'; style-src 'self' 'nonce-<nonce>'; frame-ancestors 'none'`
- **AND** `<nonce>` consists of 64 hexadecimal characters
- **AND** the HTML of the response carries the same `<nonce>` and no placeholder for it
- **AND** the policy contains neither `'unsafe-inline'` nor a hash
- **AND** the response carries `Cache-Control: no-cache`, so that no cache hands one nonce to several visitors

#### Scenario: Fresh nonce for each response
- **WHEN** a browser requests `/` twice
- **THEN** the two responses carry different nonces

### Requirement: Failure of the nonce generator
When the random generator fails, the entry page SHALL answer with status 500 and `Cache-Control: no-store`, and the process SHALL keep serving.

#### Scenario: Random generator fails on the entry page
- **WHEN** the random generator of the operating system fails while Adunata serves the entry page
- **THEN** the response has status 500, an empty body, `Cache-Control: no-store` and `Content-Security-Policy: default-src 'self'; frame-ancestors 'none'`
- **AND** the server logs the error and the process keeps running, so the next request for `/` is answered with status 200 once the generator works again

### Requirement: Identifier for a technical error on sign-in, sessions and roles
When a sign-in, a sign-out, the check of a session or an action on the organizer role fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier. The entry SHALL hold neither the message of the database nor personal data.

#### Scenario: Database fails while a role is revoked
- **WHEN** an organizer revokes the role of a member and the database fails in the middle of the action
- **THEN** the member keeps the role, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

#### Scenario: Database fails while a session is checked
- **WHEN** a signed-in organizer sends a request and the database fails while Adunata checks the session
- **THEN** the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

### Requirement: Technical error in a request for a sign-in link
When a request for a sign-in link fails for a technical reason, Adunata SHALL store nothing of the request, SHALL answer as for every other request for a sign-in link and SHALL write one log entry with a unique identifier and the name of the action. The answer SHALL NOT show whether the address belongs to an organizer.

#### Scenario: Database fails while the link is stored
- **WHEN** an active organizer requests a sign-in link and the database refuses to store it
- **THEN** no link and no mail are stored, the answer equals the answer for an unknown address, and the log holds one entry with an identifier and without the mail address

### Requirement: Log entry for each action on members and sections
For each action of an organizer that lists, adds, changes, deletes or moves a member or a section, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data. A step that another part of Adunata runs inside the action SHALL write no entry of its own.

#### Scenario: Action that succeeds
- **WHEN** an organizer moves a section
- **THEN** the log holds one entry with the name of the action and the status 200

#### Scenario: Action that changes other data
- **WHEN** an organizer deactivates a member who holds the organizer role
- **THEN** the log holds one entry for the change of the member and none for the role that goes with it

### Requirement: Identifier for a technical error on members and sections
When an action of an organizer on a member or a section fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier and the name of the action. The entry SHALL hold neither the message of the database nor personal data.

#### Scenario: Database fails in the middle of an action
- **WHEN** an organizer adds a section with a member and the database refuses the change of that member
- **THEN** no section is stored, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier and without the name of the member

### Requirement: Log entry for each action on gatherings and projects
For each action of an organizer that reads one gathering or one project, that creates, changes, cancels or deletes a gathering and that creates, changes or deletes a project, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data and no secret. What follows inside the action, such as queuing the cancellation mails, SHALL write no entry of its own.

#### Scenario: Gathering created
- **WHEN** an organizer creates a gathering
- **THEN** the log holds one entry with the name of the action and the status 201, and the entry holds neither the title nor a place

#### Scenario: Cancellation with mails
- **WHEN** an organizer cancels a gathering with three notified members
- **THEN** the log holds one entry for the cancellation and none for the mails

#### Scenario: List of gatherings
- **WHEN** an organizer reads the list of gatherings, the list of projects, the counts of a gathering or the check of a join
- **THEN** this requirement demands no log entry for it

#### Scenario: Refused change
- **WHEN** an organizer changes a gathering that has ended
- **THEN** the log holds one entry with the name of the action and the status 422

### Requirement: Identifier for a technical error on gatherings and projects
When an action that creates, changes, cancels or deletes a gathering or that creates, changes or deletes a project fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier. The entry SHALL hold neither the message of the database nor personal data. The same SHALL hold when the failure happens while invitations, line-ups or mails follow the action.

#### Scenario: Database fails while a gathering is cancelled
- **WHEN** an organizer cancels a gathering and the database fails while the cancellation mails are queued
- **THEN** the gathering is not cancelled, the outbox holds no new mail, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

#### Scenario: Database fails while a project is read
- **WHEN** an organizer reads a project and the database fails
- **THEN** the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

### Requirement: Schema check of other commands
A command other than `serve` that uses the database, such as `grant-organizer`, SHALL never change the schema. Before it reads or changes any other data, it SHALL check that the database holds every migration of its release with the same content and that the newest migration of its release is not below the oldest schema version that the database holds. If the check fails, the command SHALL change nothing and exit with status 65, and the log SHALL name the cause.

#### Scenario: Database behind the release
- **WHEN** an operator runs `grant-organizer` against a database that lacks migrations of this release
- **THEN** it exits with status 65, the log names the version of the database and the version that the release needs and says to start the server of this release first, and schema, members and roles stay unchanged

#### Scenario: Database without a schema
- **WHEN** an operator runs `grant-organizer` against an empty database
- **THEN** it exits with status 65 with the message for a database behind the release, which names version 0 for the database, and the database stays empty

#### Scenario: Database no longer supports the release
- **WHEN** an operator runs `grant-organizer` against a database whose oldest schema version is above the newest migration of this release
- **THEN** it exits with status 65 and the same message as `serve`, and schema, members and roles stay unchanged

#### Scenario: Applied migration with other content
- **WHEN** an operator runs `grant-organizer` against a database that holds an applied migration which the release has with other content
- **THEN** it exits with status 65, and schema, members and roles stay unchanged

#### Scenario: Database matches the release
- **WHEN** an operator runs `grant-organizer` against a database that the server of the same release has migrated
- **THEN** the member is an active organizer and the command exits with status 0

### Requirement: Other commands on the schema of a newer release
Applied migrations that its release does not know SHALL NOT stop a command other than `serve` that uses the database, such as `grant-organizer`, as long as the check in "Schema check of other commands" passes.

#### Scenario: Database ahead of the release
- **WHEN** an operator runs `grant-organizer` against a database that a newer release migrated and whose oldest schema version is not above the newest migration of this release
- **THEN** the member is an active organizer, the command exits with status 0 and the schema stays unchanged

### Requirement: Settings of the NixOS module
The NixOS module SHALL have an option for each setting in the table of settings of the configuration reference. The plain passwords of the database and the mail server and the two settings of mail confinement SHALL be the only exceptions. An optional setting whose option is unset SHALL stay out of the environment of the service, unless the option has a default.

#### Scenario: Name of the ensemble
- **WHEN** an operator sets `services.adunata.ensemble.name` to `Vocal Ensemble Lindenhall`
- **THEN** `GET /api/legal-links` of the instance returns `ensembleName` as `Vocal Ensemble Lindenhall`

#### Scenario: Percent sign in the name of the ensemble
- **WHEN** an operator sets `services.adunata.ensemble.name` to `100 %Lindenhall`
- **THEN** `GET /api/legal-links` of the instance returns `ensembleName` as `100 %Lindenhall`

#### Scenario: Name of the ensemble not set
- **WHEN** an operator leaves `services.adunata.ensemble.name` unset
- **THEN** the unit of the service sets no `ADNT_ENSEMBLE_NAME`

#### Scenario: Reference names a setting that the module lacks
- **WHEN** a contributor adds a setting to the table of settings of the configuration reference and neither sets its variable in the module nor adds an exception with a reason
- **THEN** the checks before a push fail with and without Nix, and the message names the variable

### Requirement: Configuration file of the NixOS module
The NixOS module SHALL have an option for the path of a configuration file. The service SHALL read the file even when only root may read it. A setting that the module passes from an option, including the default of an option, SHALL win over the same setting in the file. When a configuration file is named, the module SHALL refuse an option whose value is empty, because Adunata takes an empty variable as not set.

#### Scenario: File that only root may read
- **WHEN** an operator sets `services.adunata.configFile` to a file that belongs to root with mode `0600` and sets `imprint-url` in the table `legal`
- **AND** leaves `services.adunata.legal.imprintUrl` unset
- **THEN** Adunata starts and `GET /api/legal-links` returns that address as `imprintUrl`

#### Scenario: Option and file set the same setting
- **WHEN** the file sets `name` in the table `ensemble` and `services.adunata.ensemble.name` holds another name
- **THEN** `GET /api/legal-links` returns the name from the option

#### Scenario: Default of an option and the file
- **WHEN** the file sets `listen-address` in the table `http` to `127.0.0.1:9000` and the operator leaves `services.adunata.http.listenAddress` at its default
- **THEN** Adunata listens on `127.0.0.1:8080`

#### Scenario: Empty option next to a file
- **WHEN** an operator sets `services.adunata.configFile` and sets `services.adunata.smtp.host` to an empty string
- **THEN** the evaluation of the configuration fails, and the message names `ADNT_SMTP_HOST`

#### Scenario: No file named
- **WHEN** an operator leaves `services.adunata.configFile` unset
- **THEN** the unit of the service sets no `ADNT_CONFIG_FILE` and loads no credential for it

### Requirement: Retention periods of the NixOS module
The options of the NixOS module for the retention periods SHALL have no default, so that the periods in the configuration file apply when the options are unset.

#### Scenario: Retention periods in the file
- **WHEN** the file sets `comment-days` in the table `retention` to `never` and the operator leaves `services.adunata.retention.commentDays` unset
- **THEN** the unit of the service sets no `ADNT_RETENTION_COMMENT_DAYS`, and Adunata keeps the comments

### Requirement: Documented backup
The operating documentation SHALL describe how an operator backs up an instance for each supported installation method. It SHALL name the database, the settings and the secrets as the parts of a backup and say where each method keeps them. It SHALL say that a backup needs the same protection as the database.

#### Scenario: Parts of a backup
- **WHEN** an operator reads the guide for backup and restore
- **THEN** it names the database, the settings and the secrets and says for NixOS, the container and the release binary where settings and secrets live

#### Scenario: Back up a running instance
- **WHEN** an operator runs the backup command of the guide for their installation method while Adunata runs
- **THEN** they get one file with all data of the instance, which only their user can read, and Adunata keeps running

#### Scenario: Backup over an existing file
- **WHEN** an operator runs the backup command and a dump from an earlier backup exists that others can read
- **THEN** only the operator's user can read the new dump, and the earlier dump stays as it is when the backup fails

#### Scenario: Two backups at the same time
- **WHEN** an operator runs the backup command while another run of it in the same directory has not finished
- **THEN** each run writes to a file of its own, and `adunata.dump` always holds one complete backup

#### Scenario: Confidential content
- **WHEN** an operator reads what a backup holds
- **THEN** the guide says that it holds personal data and the content of waiting mail with its personal links, and that it needs the same protection as the database

#### Scenario: Running release on NixOS
- **WHEN** an operator on NixOS reads which release to note with a backup
- **THEN** the guide names the revision of the input `adunata` in `flake.lock` and says that it is the running release only if the running system was built after the last change of `flake.lock`

#### Scenario: Key of a secret manager
- **WHEN** an operator on NixOS whose password files come from a secret manager reads what to copy
- **THEN** the guide names the key that decrypts the sources of these files and says that a new host cannot create the files without it

#### Scenario: Running image from no registry
- **WHEN** an operator whose container of Adunata exists saves its image from no registry as the guide describes, and the tag of that image has moved to another image since the container was created
- **THEN** the command saves the image that the container runs or fails, and never saves the image that the tag names now

### Requirement: Documented restore
The operating documentation SHALL describe for each supported installation method how an operator restores a backup into an empty database. An instance of the release that wrote the backup SHALL start on the restored database and hold the data of the backup.

#### Scenario: Start on a restored database
- **WHEN** an operator restores a backup into an empty database as the guide describes and starts the release that wrote it
- **THEN** the health endpoint reports ready, the instance holds the data of the backup and the database user of Adunata owns every restored table and schema of Adunata

#### Scenario: Settings and secrets on a new host
- **WHEN** an operator follows the restore in the guide on a new host
- **THEN** the settings and secrets of the backup are in place before Adunata starts, and no later step overwrites them

#### Scenario: Current database stays until the restore worked
- **WHEN** an operator follows the restore in the guide on a host whose database still exists
- **THEN** the old database stays under another name until the operator deletes it, and the guide says how to return to it and to the release that ran before, without deleting the restored one and without keeping settings that the operator changed only for the restore

#### Scenario: Old database of an earlier restore is left
- **WHEN** an operator follows the restore in the guide and a database with the name for the old database already exists
- **THEN** the commands stop before they change a database, and the guide says to look at the data of the leftover database before deleting it

#### Scenario: Go on after an interrupted restore
- **WHEN** an earlier restore stopped between setting the current database aside and restoring the backup, so that `adunata` is empty or missing and `adunata_before_restore` holds the current data
- **THEN** the guide says how to recognize this case without taking a failed command for an empty database, gives commands for each installation method that lead to the restore of the backup and leave `adunata_before_restore` as it is, and says to keep the existing `restore.dump` before the command that would replace it

#### Scenario: Restored database of an earlier return is left
- **WHEN** an operator follows the restore in the guide and a database `adunata_restored` exists
- **THEN** the guide says before the commands that set the current database aside to look at it and delete it, because the return to the old database fails while it exists

#### Scenario: Scheduled backup during a restore
- **WHEN** a scheduled backup would replace `adunata.dump` or its copy on another host while an operator follows the restore
- **THEN** the guide has the operator stop scheduled backups and the jobs that copy the dump before the current database is set aside, the restore reads a copy of the dump under another name, and the guide says when to start the backups again and when to delete the copy

#### Scenario: Return to the old database on NixOS
- **WHEN** an operator on NixOS returns to the old database after a restore with another release, mail confinement, raised retention periods or another `public-url`
- **THEN** the guide has them select the earlier release and undo these settings in one rebuild, and says that a rebuild with confinement still on can send the waiting mail to the test mailbox and count it as sent

#### Scenario: Try-out on another host
- **WHEN** an operator tries out a backup on another host as the guide describes
- **THEN** they set `public-url` to the address of that host before Adunata starts, and the guide says what fails with the address of the production instance

#### Scenario: Release on a new NixOS host
- **WHEN** an operator restores a backup on a new NixOS host and the `flake.lock` in the backup names an older release than the one noted with the dump
- **THEN** the guide has them select the noted revision before they build the system

#### Scenario: Effects of the time since the backup
- **WHEN** an operator reads the restore in the guide
- **THEN** it says before the step that starts the instance that links created after the backup no longer work and that Adunata deletes restored data whose retention period has ended

#### Scenario: Release for a restore
- **WHEN** an operator reads the restore in the guide
- **THEN** it says that the release must be the one that wrote the backup or a newer one and that an older release exits with status 65 if its newest migration is below the oldest schema version in the backup

### Requirement: Waiting mail after a restore
Adunata SHALL send mail that waited in the outbox at the time of the backup after a restore, even when it had sent that mail after the backup. The operating documentation SHALL say so.

#### Scenario: Mail sent between backup and restore
- **WHEN** a mail waits at the time of the backup, Adunata delivers it afterwards and an operator then restores the backup and starts the instance
- **THEN** the mail server receives the mail a second time

#### Scenario: Notice in the guide
- **WHEN** an operator reads the restore in the guide
- **THEN** it says before the step that starts the instance that waiting mail goes out again and how to keep it from the real recipients when they only try out a backup

### Requirement: Update without a backup
The operating documentation SHALL describe an update that needs no backup. It SHALL say what a failed migration and an unconfirmed commit leave behind and link to the guide for backup and restore.

#### Scenario: Read the section about updates
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it neither asks for a backup nor recommends one, and it says that a failed migration leaves the database as it was before the update and that the older release starts on it again

#### Scenario: Read about an unconfirmed commit
- **WHEN** an operator reads in that section about a connection that breaks off during the commit
- **THEN** it says that the database may already be migrated and that the operator starts the new release again

#### Scenario: Older release after an update
- **WHEN** an operator reads in that section how to go back to an older release after an update that applied migrations
- **THEN** it says that the older release starts on the migrated database unless the database no longer supports it, that the older release otherwise exits with status 65 and changes nothing, and that the operator then starts the newer release again or restores a backup that the older release wrote, with a link to the restore
- **AND** it says that the operator first takes settings out of the configuration file that the older release does not know

### Requirement: SBOM of each artifact
Each OCI image per architecture and each release archive SHALL have one SBOM in CycloneDX as JSON that the build of the artifact produces. It SHALL name Adunata with its version and list each third-party crate compiled into the server for the target of the build and each client package that `client/pnpm-lock.yaml` resolves for the client, including transitive and peer dependencies. Tools of the build, such as compilers and pnpm, SHALL NOT be listed.

#### Scenario: Crates of the server
- **WHEN** an operator reads the SBOM of an artifact
- **THEN** it lists each third-party crate that `licenses.txt` of the same artifact names and that is compiled for the target of the build, with its version and package URL

#### Scenario: Crate that is not compiled
- **WHEN** `server/Cargo.lock` holds a crate that no enabled feature compiles for the target, such as `sqlx-mysql`
- **THEN** the SBOM does not list it

#### Scenario: Packages of the client
- **WHEN** an operator compares the SBOM with the packages of the client in `client/pnpm-lock.yaml`
- **THEN** the SBOM lists each of them with its version and package URL, and it does not list pnpm

#### Scenario: Schema
- **WHEN** the build produces an SBOM that violates the JSON schema of its CycloneDX version
- **THEN** the checks of the build fail

#### Scenario: Same input
- **WHEN** the same commit is built twice for the same architecture
- **THEN** both SBOMs are byte for byte the same

### Requirement: Role of a client package in the SBOM
The SBOM SHALL tell for each client package whether it is part of the bundle that browsers load. A package in the bundle SHALL have the scope `required` and every other package, which only build and test use or whose code the bundle leaves out, the scope `excluded`.

#### Scenario: Package in the bundle
- **WHEN** an operator looks up `react` in the SBOM
- **THEN** its scope is `required`

#### Scenario: Tool for build and test
- **WHEN** an operator looks up `vitest` in the SBOM
- **THEN** its scope is `excluded`

#### Scenario: Development dependency that reaches the browser
- **WHEN** a package is a development dependency but reaches the browser through the stylesheet, such as `tailwindcss`
- **THEN** its scope is `required`

#### Scenario: Runtime code of the bundler
- **WHEN** the bundler adds runtime code of its own to the bundle, as `vite` and `rolldown` do
- **THEN** the scope of its package is `required`

### Requirement: System packages in the SBOM of the image
The SBOM of an OCI image SHALL list each package from nixpkgs in the runtime closure of the image with its version. The SBOM of a release archive SHALL list none, because the distribution provides glibc and libgcc_s.

#### Scenario: Read the SBOM of the image
- **WHEN** an operator reads the SBOM of the image
- **THEN** it lists the packages that have a directory with license texts in `/share/licenses`, such as glibc and the CA bundle

#### Scenario: New package in the image
- **WHEN** a package from nixpkgs enters the runtime closure of the image without an entry in its SBOM
- **THEN** the checks of the build fail and name the package

### Requirement: Places of the SBOM
The release archive SHALL contain its SBOM as `sbom.cdx.json` next to `licenses.txt`, and the OCI image SHALL contain its own as `/share/licenses/sbom.cdx.json`. A release SHALL hold the SBOM of each archive as `adunata-<system>.cdx.json`, with the same bytes as the file in the archive.

#### Scenario: SBOM of a downloaded archive
- **WHEN** an operator downloads `adunata-x86_64-linux.tar.gz` and `adunata-x86_64-linux.cdx.json` of a release and unpacks the archive
- **THEN** `sbom.cdx.json` from the archive equals the downloaded SBOM

#### Scenario: SBOM of an image
- **WHEN** an operator copies the license directory out of the OCI image as the operating guide describes
- **THEN** it contains `sbom.cdx.json`

### Requirement: Attestations of published artifacts
For each commit that gets an index `sha-<commit>`, signed attestations SHALL exist for the build provenance and for the SBOM of both release archives and of both image manifests, bound to the digest of each artifact. They SHALL exist before the index does. The attested SBOM SHALL equal the SBOM inside the artifact.

#### Scenario: Verify an archive
- **WHEN** an operator verifies a release archive as the operating guide describes
- **THEN** the verification succeeds and names the workflow of this repository that published the archive

#### Scenario: Verify an image
- **WHEN** an operator verifies the manifest of a version for their architecture as the operating guide describes
- **THEN** the verification succeeds, although the index of the version is another one than the index of the commit

#### Scenario: Replaced archive
- **WHEN** someone replaces an archive and `SHA256SUMS` of a release and an operator verifies that archive
- **THEN** the verification fails

#### Scenario: Attestation fails
- **WHEN** an attestation of a commit cannot be created
- **THEN** the commit gets no index and `nightly` stays where it is

### Requirement: Verified attestations before a release
A release SHALL publish nothing until the build provenance and the SBOM of both archives and both image manifests are verified as attested by the workflow `publish` on `main` of this repository. A check of a tag without publishing SHALL verify them too.

#### Scenario: Attestation missing
- **WHEN** someone pushes a tag on a commit for which one of these attestations does not exist
- **THEN** nothing is published and the release workflow names the artifact and the kind of attestation

#### Scenario: Attested SBOM differs
- **WHEN** the attested SBOM of an archive or an image differs from the SBOM inside it, or the SBOM file next to an archive differs from the SBOM in the archive
- **THEN** nothing is published and the release workflow names the archive or the image

#### Scenario: Check without publishing
- **WHEN** a maintainer starts the release workflow by hand for a commit that meets every other condition of a release
- **THEN** it verifies the same attestations and publishes nothing

### Requirement: Log entry while a start waits
While `serve` waits because another instance holds the lock for migrations, it SHALL write one log entry that says so. Adunata SHALL set no limit for the wait.

#### Scenario: Another instance holds the lock
- **WHEN** `serve` starts while another instance holds the lock for migrations
- **THEN** it logs once that it waits for another instance, and it goes on with the start when the lock is free

#### Scenario: Lock is free
- **WHEN** `serve` starts and no other instance holds the lock
- **THEN** it logs no entry about a wait

### Requirement: Changeable settings of the NixOS module
The option of the NixOS module for each setting that the capability instance-settings calls changeable SHALL have no default. The module SHALL set the variable of such a setting only when the operator sets its option. A value set there SHALL lock the setting.

#### Scenario: No option set
- **WHEN** an operator sets none of the seven options
- **THEN** the unit of the service sets none of their variables, `ADNT_LOCALIZATION_DEFAULT_LANGUAGE` included, and organizers can change all seven settings

#### Scenario: Default language set
- **WHEN** an operator sets `services.adunata.localization.defaultLanguage` to `de`
- **THEN** the unit sets `ADNT_LOCALIZATION_DEFAULT_LANGUAGE` to `de` and the page "Settings" shows the language as locked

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

### Requirement: Documented update steps
The operating documentation SHALL give the steps of an update for each supported way to install Adunata. The steps SHALL keep the settings and the secrets of the instance.

#### Scenario: Update on NixOS
- **WHEN** an operator with the NixOS module reads the section about updates in the installation guide
- **THEN** it gives the commands that update the flake input of Adunata and rebuild the system
- **AND** it says that an input without a tag follows the newest commit on `main` and how to select a release

#### Scenario: Update of the container
- **WHEN** an operator with the container reads that section
- **THEN** it gives the commands that pull the image and recreate the container of Adunata
- **AND** it says that an operator who runs the tag of a full version first changes `image` in the Compose file
- **AND** it says that the commands alone bring the newest patch release to an operator who runs the tag of a minor version, and that this operator changes `image` to move to another minor version
- **AND** it says that an update by a tag that moves, such as `latest` or the tag of a minor version, does not verify the image, and links to the steps that verify a digest
- **AND** it says how to update a container that runs without Compose

#### Scenario: Change from a commit on `main` to a release
- **WHEN** an operator who runs a commit from `main`, through the flake input or an image with the tag `nightly` or `sha-<commit>`, reads that section
- **THEN** it says that the release must contain the running commit
- **AND** it says where to read the running commit and how to check that a release contains it

#### Scenario: Update of the release binary
- **WHEN** an operator with the release binary runs the commands for the release binary on a host with a running instance
- **THEN** the binary and the unit are those of the newer release and the service runs the newer release
- **AND** every file under `/etc/adunata` and every drop-in that `systemctl edit` writes without `--full` is as before
- **AND** copies of the earlier binary and unit are in the directory of the archive
- **AND** the section says before the commands that install that changes made in the unit file itself are lost, also those made with `systemctl edit --full`, and shows how to find them

#### Scenario: Archive of an earlier release
- **WHEN** an operator with the release binary reads that section and still has the archive of the earlier release, which has the same file name
- **THEN** it tells the operator to download the newer archive and its checksums into an empty directory and to verify the archive before the installation

#### Scenario: Newer release with a new setting
- **WHEN** an operator reads that section before the update
- **THEN** it tells the operator to read "Before you update" in the release notes of each minor release that the update reaches or skips
- **AND** it says that a patch release needs no such step

#### Scenario: Confirmation of an update
- **WHEN** an operator has run the commands for one of the ways to install
- **THEN** the section says that they can end although Adunata fails to start, and names the health endpoint and the log to check

#### Scenario: Operator who wants a backup
- **WHEN** an operator reads that section and wants a backup before the update
- **THEN** it links to the guide for backup and restore and says that the update needs none

### Requirement: Cause of a failed schema check or lock
If the database answers the query for its schema version or for the oldest schema version with an error, `serve` and every command that only checks the schema SHALL log that the check of the database schema failed, together with that error. When such a query fails, they SHALL call the database unreachable only if the connection to it fails. If `serve` fails to take the lock for migrations, it SHALL log a message that names the lock, says that no migration ran and holds the cause.

#### Scenario: Start without the privilege to read the applied migrations
- **WHEN** `serve` starts and the database user may not read the table of applied migrations
- **THEN** it exits with status 1, the log says that the check of the database schema failed and holds the error of the database, and it does not say that the database is unreachable

#### Scenario: Other command without the privilege to read the applied migrations
- **WHEN** an operator runs `grant-organizer` and the database user may not read the table of applied migrations
- **THEN** it exits with status 1 and logs the same message as `serve`

#### Scenario: Table of applied migrations without versions
- **WHEN** `serve` or `grant-organizer` runs against a database whose table of applied migrations lacks the column `version`
- **THEN** it exits with status 65, and the log says that the check of the database schema failed and holds the error of the database

#### Scenario: Connection fails during the query for the schema version
- **WHEN** the connection to the database fails without an answer of the database while Adunata asks for the schema version
- **THEN** it exits with status 75 and logs that the database is unreachable

#### Scenario: Lock timeout while another instance holds the lock
- **WHEN** `lock_timeout` is set in PostgreSQL for the database or its user and another instance holds the lock for migrations for longer
- **THEN** `serve` exits with status 1, the log names the lock for migrations, says that no migration ran and holds the error of the database, and it does not say that a migration failed

#### Scenario: Connection lost while waiting for the lock
- **WHEN** the connection to the database breaks off while `serve` waits for the lock for migrations
- **THEN** it exits with status 75, and the log names the lock for migrations and says that no migration ran

#### Scenario: Oldest schema version cannot be read
- **WHEN** `serve` or `grant-organizer` runs and the database user may not read the oldest schema version
- **THEN** it exits with status 1, the log says that the check of the database schema failed and holds the error of the database, and the database stays unchanged

### Requirement: Oldest schema version in the database
The database SHALL hold the oldest schema version that still runs on it. A release runs on the database if its newest migration is not below that version. If the database holds no such value, Adunata SHALL take the newest applied migration as the oldest schema version. A database without an applied migration supports every release.

#### Scenario: First value
- **WHEN** Adunata starts against an empty database or against one that a release before the first value migrated, and its migrations succeed
- **THEN** the database holds an oldest schema version, and the release that started runs on it

#### Scenario: Value missing on a newer schema
- **WHEN** a database holds an applied migration newer than every migration of the release but no oldest schema version, and an operator starts that release
- **THEN** it exits with status 65 and leaves the database unchanged

### Requirement: Change of the oldest schema version
Only a migration SHALL change the oldest schema version in the database, and it SHALL never lower it. A migration after which releases below some version no longer run SHALL raise it to that version. A release no longer runs if it would fail on the new schema, if it would lose data or if a newer release could not correctly read what it wrote there. A migration after which every older release still runs SHALL leave the value as it is.

#### Scenario: Migration ends the support of older releases
- **WHEN** a start applies a migration that raises the oldest schema version
- **THEN** a release whose newest migration equals the new value still starts, and a release whose newest migration is below it exits with status 65

### Requirement: Migrations that wait for a minor release
A migration that removes what the previous minor release still uses, or that refuses what it writes, SHALL name the minor release from which it runs. A release SHALL run it only if its own year and minor version is not below the named one. No release at or above the named one SHALL be built without it.

#### Scenario: Release before the named one
- **WHEN** an operator starts a release whose source holds a migration that names a later minor release
- **THEN** it applies its own pending migrations, accepts requests and does not apply the waiting one

#### Scenario: Migration that tightens a rule
- **WHEN** a migration adds a constraint that refuses rows which the previous minor release can write
- **THEN** it names the next minor release but one and does not run before it

#### Scenario: Patch release
- **WHEN** an operator updates to a patch release whose minor release is below the named one
- **THEN** the migration stays unapplied

#### Scenario: Named minor release
- **WHEN** an operator starts the named minor release on the database of the previous minor release
- **THEN** it applies the migration and accepts requests

#### Scenario: Higher year instead
- **WHEN** a migration names the minor release 2027.3 and the release after 2027.2 is 2028.0
- **THEN** the release 2028.0 applies the migration

#### Scenario: Migration still waits in its own release
- **WHEN** the version of the project reaches the release that a waiting migration names
- **THEN** the build fails and names the migration until it no longer waits

#### Scenario: Update across several minor releases
- **WHEN** an operator updates across several minor releases at once
- **THEN** the start applies every pending migration whose named release is reached, in the order of their numbers, together or not at all

### Requirement: Same migrations in every patch release
A patch release SHALL run exactly the migrations that the first release of its minor version runs. The release process SHALL refuse a patch release that would run another one. A migration that waits for a later release does not count.

#### Scenario: New migration in a patch release
- **WHEN** a maintainer tags `v2.1.1` on a commit that holds a migration which `v2.1.0` lacks and which 2.1 would run
- **THEN** nothing is published, and the message names the migration and says that the next release has to raise the minor version

#### Scenario: Fix without a migration
- **WHEN** a maintainer tags `v2.1.1` on a commit whose only new migration waits for 2.3
- **THEN** the migrations do not stop the release

#### Scenario: Pull request with an unsuitable version
- **WHEN** a pull request raises the version to a patch release and holds a new migration that this release would run
- **THEN** its checks fail and name the migration

### Requirement: Return by one minor release
A stable release, whatever its patch version, SHALL work on a database that a release of the next minor version migrated. The next minor version is the one of the next release that raises the year or the minor version. The newer release SHALL afterwards start on that database and read what the older one wrote.

#### Scenario: Write after the return
- **WHEN** an operator returns to the previous minor release, a person changes data there, and the operator starts the newer release again
- **THEN** the newer release shows the change

#### Scenario: Data that the older release did not change
- **WHEN** the newer release stored data in a new shape and the older release then changes something else in the same row
- **THEN** the newer release still shows its data unchanged

#### Scenario: Deletion in the older release
- **WHEN** the newer release stored rows in a table that the older one does not know, and an organizer deletes the member, the gathering or the project that they belong to with the older release
- **THEN** the older release deletes it together with these rows, unless the newer release would refuse the deletion because of them

#### Scenario: Deletion with data that the newer release no longer uses
- **WHEN** the database holds rows of a table that the newer release no longer uses, and an organizer deletes the member, the gathering or the project that they belong to with the newer release
- **THEN** the newer release deletes it together with these rows

#### Scenario: Deletion with a new reference in a known table
- **WHEN** the newer release added a reference to a member, a gathering or a project to a table that the older release knows, and an organizer deletes its target with the older release
- **THEN** the older release deletes the target, and the row that held the reference stays without it

#### Scenario: Retention period ends during the return
- **WHEN** the retention period of data in a table that the older release does not know ends while the older release runs
- **THEN** the data stays until the newer release starts again, which then deletes it

### Requirement: Documented return by one minor release
The operating documentation SHALL say that an operator can return from a stable release to a release of the previous minor version without a backup, and what differs during that time.

#### Scenario: Read how far back
- **WHEN** an operator reads how to return to an older release
- **THEN** the guide says that every patch release of the previous minor version works on the database, that a step to a higher year counts as one minor step and that nothing is promised for older ones, even if they start

#### Scenario: Read about a return after an update across several minor releases
- **WHEN** an operator reads how to return to an older release
- **THEN** the guide says that after an update across several minor releases the return still reaches only the minor version before the new release
- **AND** it says that the release which ran before that update starts again only on a backup that it wrote, with a link to the guide for backup and restore

#### Scenario: Read about personal data during the return
- **WHEN** an operator reads the guide to personal data, which the guide to updates links at the return to an older release
- **THEN** it says that data which only the newer release knows is deleted with its member, gathering or project but does not expire until the newer release runs again
- **AND** it names a waiting mail of an unknown kind and a refused deletion as exceptions

#### Scenario: Read about data that a release no longer uses
- **WHEN** an operator reads the guide to personal data
- **THEN** it says that data which a release no longer uses does not expire until the next minor release removes it

### Requirement: Release checked against its predecessor
A release SHALL be refused unless the checks of its commit ran the tests of the first release of the newest stable minor version before it against its schema. The first stable release and releases before it have no predecessor to check.

#### Scenario: Checks used an older release
- **WHEN** a maintainer tags a commit whose checks ran the tests of another release than that, or of a commit that its tag does not name
- **THEN** nothing is published and the message names the release that the checks have to use

#### Scenario: Checks without a predecessor
- **WHEN** a maintainer tags a commit whose checks ran no tests of an earlier release although a stable release exists
- **THEN** nothing is published and the message names the release that the checks have to use

#### Scenario: Pull request that raises the version
- **WHEN** a pull request raises the version while its checks run the tests of another release than that
- **THEN** its checks fail and name the release that they have to use

#### Scenario: Pre-release
- **WHEN** a maintainer tags the pre-release `v2.2.0-rc.1` and the newest stable minor version is 2.1
- **THEN** its checks have to use `v2.1.0`

#### Scenario: No stable release yet
- **WHEN** a maintainer tags the first stable release
- **THEN** the missing predecessor does not stop the release

### Requirement: Documented meaning of a version
The operating documentation SHALL say what each part of a version `YEAR.MINOR.PATCH` means for an operator and which parts of an instance the promise covers. It SHALL call a release with the patch version 0 a minor release.

#### Scenario: Read the parts of a version
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it says that the first part is a year, that it rises with the first minor release of a year and that it promises nothing
- **AND** it says that a minor release may need an action and that its release notes name the action under "Before you update"
- **AND** it says that a patch release needs no action

#### Scenario: Read what the promise covers
- **WHEN** an operator reads that section
- **THEN** it names the schema of the database, the settings, the options of the NixOS module, the commands with their exit statuses, the links in mails and what the image, the archive and the host need as what a patch release keeps
- **AND** it says that a patch release may add an optional setting, a command or a feature

#### Scenario: Read how a setting is retired
- **WHEN** an operator reads that section
- **THEN** it says that a minor release first deprecates a setting, that the setting keeps working and that the release notes name the release from which it is gone
- **AND** it says that only a later minor release removes or renames the setting
- **AND** it says that the same holds for an option of the NixOS module, a command and a link in a mail
- **AND** it says that Adunata refuses to start with a key in the configuration file that it no longer knows and names the key
- **AND** it says that Adunata logs a warning for a variable that it no longer knows, names the variable and takes the setting from the next source, which is the configuration file, the database or the default

#### Scenario: Read which releases get fixes
- **WHEN** an operator reads that section
- **THEN** it says that only the newest minor version gets fixes, also for vulnerabilities, and that a fix arrives as a patch release
- **AND** it says that a fix arrives with the next minor release when the project already holds a change that a patch release may not bring

#### Scenario: Read what the tag latest follows
- **WHEN** an operator with the container reads that section
- **THEN** it says that the tag `latest` follows every stable release, also a minor release that needs an action
- **AND** it says that a release which misses or refuses a setting of the environment, the configuration file or a secret file stops before it changes the database and that the earlier image starts again
- **AND** it says that a release has no such check for anything else that it needs
- **AND** it says that an operator who wants to read "Before you update" first runs a version tag

#### Scenario: Read about tools that update by themselves
- **WHEN** an operator reads that section
- **THEN** it says that a tool which treats a higher minor version as compatible can install a release that needs an action

### Requirement: Patch release without action for the operator
A patch release SHALL start and work on an instance of an earlier release of the same minor version without a change to its settings, its secrets, the options of the NixOS module or the way the operator calls a command. A link in a mail that an earlier release of that minor version sent SHALL still lead to its page.

#### Scenario: Update to a patch release
- **WHEN** an operator replaces `2027.1.0` by `2027.1.2` and changes nothing else
- **THEN** the instance starts and accepts requests

#### Scenario: Optional setting of a patch release
- **WHEN** `2027.1.2` knows an optional setting that `2027.1.0` lacks and the operator does not set it
- **THEN** the instance behaves as it does without that setting

#### Scenario: Return to an earlier patch release with the new setting
- **WHEN** the operator has set that setting in the configuration file and returns to `2027.1.0`
- **THEN** `2027.1.0` refuses to start and names the setting, and it starts once the operator has removed the setting

#### Scenario: Link from a mail of an earlier patch release
- **WHEN** a member opens a link from a mail that `2027.1.0` sent while the instance runs `2027.1.2`
- **THEN** the link leads to the page it led to before, unless the link has expired

### Requirement: Removal only after a deprecation
A minor release SHALL remove or rename a setting, an option of the NixOS module, a command or a flag, and SHALL end a kind of link in mails, only if an earlier minor release deprecated it. What is deprecated SHALL work as before until the release that removes it.

#### Scenario: Deprecated setting
- **WHEN** `2027.2.0` deprecates a setting and an operator runs `2027.2.0` or one of its patch releases with that setting
- **THEN** the setting has the effect it had in `2027.1.0`

#### Scenario: Removal in a later minor release
- **WHEN** `2027.2.0` deprecated a setting
- **THEN** `2027.3.0` is the first release that may remove it

#### Scenario: Renamed setting
- **WHEN** `2027.2.0` gives a setting a new name
- **THEN** `2027.2.0` and its patch releases accept the old name with the same effect, and `2027.3.0` is the first release that may refuse it

#### Scenario: Deprecated command
- **WHEN** `2027.2.0` deprecates a command or a flag and an operator calls it in `2027.2.0`
- **THEN** it does what it did in `2027.1.0` and exits with the same status

#### Scenario: Link in a mail
- **WHEN** `2027.2.0` changes the address of a page that a mail of `2027.1.0` links
- **THEN** the old link leads to that page in `2027.2.0` and its patch releases, unless the link has expired

### Requirement: Start that stops before the database changes
A start that refuses a setting from the environment, the configuration file or a secret file SHALL exit before it applies a migration. The release that ran before SHALL then start on the database as it did before.

#### Scenario: Image behind latest that needs an action
- **WHEN** a container follows `latest` to a minor release that no longer knows a key of its configuration file
- **THEN** the newer release exits with status 78, names the key and applies no migration
- **AND** the earlier image starts and accepts requests

#### Scenario: New required setting
- **WHEN** an operator starts a minor release that requires a setting which the instance lacks
- **THEN** the release exits with status 78, names the setting and applies no migration

#### Scenario: Unusable settings of the mail server
- **WHEN** an operator starts a release that refuses the settings of the mail server of the instance
- **THEN** the release exits with status 78 and applies no migration

#### Scenario: Release that needs no action
- **WHEN** a container follows `latest` to a release that accepts every setting of the instance
- **THEN** the release applies its migrations and accepts requests

### Requirement: Same settings in every patch release
The release process SHALL refuse a patch release whose configuration reference lacks a setting that an earlier stable release of its minor version names, names another table, key, variable or default for one or no longer calls one optional. It SHALL refuse a patch release that adds a required setting. A new setting that is optional or required only together with another one SHALL NOT stop the release.

#### Scenario: Setting removed in a patch release
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference lacks a setting that `v2027.1.0` names
- **THEN** nothing is published, and the message names the setting and says that the next release has to be a minor release

#### Scenario: Default changed in a patch release
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference names another default for a setting than `v2027.1.0`
- **THEN** nothing is published and the message names the setting and both defaults

#### Scenario: Required setting added in a patch release
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference names a required setting that `v2027.1.0` lacks
- **THEN** nothing is published and the message names the setting

#### Scenario: Optional setting that gets a condition
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference requires a setting together with another one that `v2027.1.0` calls optional
- **THEN** nothing is published and the message names the setting

#### Scenario: Setting of an earlier patch release removed
- **WHEN** `v2027.1.1` added an optional setting and a maintainer tags `v2027.1.2` on a commit whose configuration reference lacks it
- **THEN** nothing is published and the message names the setting and `v2027.1.1`

#### Scenario: New setting that another one requires
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference adds a setting that is required only together with another one
- **THEN** the settings do not stop the release, and the run shows a warning that names the setting

#### Scenario: Configuration reference without a table
- **WHEN** the configuration reference of the commit or of the earlier release holds no row of settings or lacks one of the compared columns
- **THEN** nothing is published and the message names the side and what is missing

#### Scenario: Patch release without its first release
- **WHEN** a maintainer tags `v2027.1.1` and no tag `v2027.1.0` exists
- **THEN** nothing is published and the message names the missing tag

#### Scenario: Optional setting added in a patch release
- **WHEN** a maintainer tags `v2027.1.1` on a commit whose configuration reference only adds a setting that is not required
- **THEN** the settings do not stop the release

#### Scenario: Changed description of a setting
- **WHEN** a maintainer tags `v2027.1.1` on a commit that only rewords the meaning of a setting
- **THEN** the settings do not stop the release

#### Scenario: Pull request with an unsuitable version
- **WHEN** a pull request raises the version to a patch release and its configuration reference lacks a setting of an earlier stable release of that minor version
- **THEN** its checks fail and name the setting

### Requirement: Released migrations stay unchanged
The release process SHALL refuse a release whose commit lacks a migration of an earlier stable release or holds it with another content. A minor release SHALL be free to add migrations.

#### Scenario: Changed migration
- **WHEN** a maintainer tags `v2027.2.0` on a commit that changed a migration which `v2027.1.0` holds
- **THEN** nothing is published and the message names the migration

#### Scenario: Deleted migration
- **WHEN** a maintainer tags `v2027.2.0` on a commit that lacks a migration which `v2027.1.0` holds
- **THEN** nothing is published and the message names the migration

#### Scenario: New migration in a minor release
- **WHEN** a maintainer tags `v2027.2.0` on a commit that only adds migrations to those of `v2027.1.0`
- **THEN** the migrations do not stop the release

#### Scenario: Pull request that raises the version
- **WHEN** a pull request raises the version and changed a migration of an earlier stable release
- **THEN** its checks fail and name the migration

#### Scenario: No stable release yet
- **WHEN** a maintainer tags the first stable release
- **THEN** the missing earlier release does not stop the release

### Requirement: Configuration reference checked against the binary
The configuration reference SHALL name exactly the settings that the binary accepts, each with its variable and its default, and SHALL call exactly those settings required without which the binary refuses to start. The checks SHALL fail when the two differ.

#### Scenario: Setting without a row
- **WHEN** a change adds a setting to the binary and no row to the configuration reference
- **THEN** the checks fail and name the setting

#### Scenario: Row without a setting
- **WHEN** the configuration reference names a setting that the binary does not accept
- **THEN** the checks fail and name the setting

#### Scenario: Default differs
- **WHEN** the configuration reference names another default for a setting than the binary uses
- **THEN** the checks fail and name the setting and both defaults

#### Scenario: Required setting called optional
- **WHEN** the binary refuses to start without a setting that the configuration reference calls optional
- **THEN** the checks fail and name the setting

#### Scenario: Change of the configuration reference alone
- **WHEN** a pull request changes only the configuration reference
- **THEN** its checks run this comparison

### Requirement: Update across several releases
An update from a stable release to any later release SHALL leave the same schema and the same data as an update through every release between them. No release between them has to run.

#### Scenario: Update that skips minor releases
- **WHEN** an operator replaces `2027.1.0` by `2027.4.0` and no release between them ever ran on the database
- **THEN** the instance starts and shows every member, project, gathering and response as an instance does that ran `2027.2.0` and `2027.3.0` in between

#### Scenario: Update from the oldest stable release
- **WHEN** an operator replaces the first stable release by the newest release
- **THEN** the newest release applies every migration since that release and accepts requests

#### Scenario: Key removed by a skipped release
- **WHEN** the configuration file of that operator holds a key that a skipped release removed
- **THEN** the newer release refuses to start, names the key and leaves the database as it was

### Requirement: Release notes name what needs action
The release notes of a minor release, also of a pre-release with the patch version 0, SHALL start with the section "Before you update". The section SHALL name every action that the update needs from an operator or say that it needs none. It SHALL name what the release deprecates and the release from which that is gone. The release process SHALL refuse such a release without that text. The release notes of a patch release SHALL NOT hold that section.

#### Scenario: Release that removes a setting
- **WHEN** a maintainer publishes `v2027.2.0`, which removes a setting
- **THEN** its release notes start with "Before you update" and name the setting and what to do

#### Scenario: Release that deprecates a setting
- **WHEN** a maintainer publishes `v2027.2.0`, which deprecates a setting
- **THEN** its release notes name the setting under "Before you update", what replaces it and the release from which it is gone

#### Scenario: Release without an action
- **WHEN** a maintainer publishes `v2027.2.0`, which needs no action
- **THEN** its release notes start with "Before you update" and say that the update needs no action

#### Scenario: Missing text
- **WHEN** a maintainer tags `v2027.2.0` and gives no text for that section
- **THEN** nothing is published and the message says how to give the text

#### Scenario: Tag without a message of its own
- **WHEN** a maintainer pushes `v2027.2.0` as a tag that carries no message of its own
- **THEN** nothing is published, and the message of the commit does not become the text

#### Scenario: Signed tag
- **WHEN** a maintainer pushes `v2027.2.0` as a signed tag with a message
- **THEN** the release notes hold the message and not the signature

#### Scenario: Pre-release
- **WHEN** a maintainer tags `v2027.2.0-rc.1` and gives no text
- **THEN** nothing is published and the message says how to give the text

#### Scenario: Patch release
- **WHEN** a maintainer tags `v2027.2.1`, with or without a message
- **THEN** the release is published, and the release process puts only the generated part into its release notes
- **AND** a maintainer can add the fixed vulnerabilities to them afterwards

#### Scenario: Second attempt after a draft
- **WHEN** a run left a draft of the release and a maintainer pushes the tag again with another text
- **THEN** the published release holds the text of the tag that was pushed last

### Requirement: Private report of a vulnerability
The repository SHALL hold a security policy in `SECURITY.md`. It SHALL name a private way to report a vulnerability and the releases that get a fix.

#### Scenario: Report a vulnerability
- **WHEN** a person who found a vulnerability reads `SECURITY.md`
- **THEN** it links to the form for a private report on GitHub and asks not to open a public issue

#### Scenario: Read which releases get a fix for a vulnerability
- **WHEN** an operator reads `SECURITY.md`
- **THEN** it says that only the newest minor version gets a fix
- **AND** it links to the part of the installation guide that says with which release a fix arrives

### Requirement: Supported versions of PostgreSQL
Adunata SHALL support PostgreSQL 15 and every newer version that the PostgreSQL project supports. The installation guide SHALL name these versions before the first way to install.

#### Scenario: Read the supported versions
- **WHEN** an operator reads the requirements in the installation guide
- **THEN** it names PostgreSQL 15 and newer as supported
- **AND** it says that Adunata does not support a version that the PostgreSQL project no longer supports
- **AND** it says that support for PostgreSQL 15 ends on 2027-11-11, also before a release of Adunata raises the oldest version

#### Scenario: Read about the local database on NixOS
- **WHEN** an operator reads in the installation guide that the NixOS module creates a local database
- **THEN** it says that NixOS derives the version of PostgreSQL from `system.stateVersion`, which can lead to a version that Adunata does not support
- **AND** it says how to set a supported version and that existing data has to move first

#### Scenario: Read about an older version
- **WHEN** an operator with PostgreSQL 14 reads the requirements in the installation guide
- **THEN** it says that an older version may work but is neither tested nor supported

#### Scenario: Change that the oldest version does not support
- **WHEN** a change brings a query or a migration that works with a newer version of PostgreSQL and fails with PostgreSQL 15 in an integration test of the server
- **THEN** the checks of the change fail

### Requirement: Rise of the oldest supported PostgreSQL
The oldest supported version of PostgreSQL SHALL rise with the first minor release after the PostgreSQL project ended its support for that version. A patch release SHALL NOT raise it.

#### Scenario: Read when the version rises
- **WHEN** a maintainer reads how to choose a version in the guide to releases
- **THEN** it says that the first minor release after the end of support raises the oldest version and that a patch release never does
- **AND** it links to the requirements in the installation guide for the oldest version and the date on which its support ends
- **AND** it names the places to change and says that the release notes name the raise under "Before you update"

### Requirement: Supported browsers
Adunata SHALL support the current versions of Firefox, Chrome, Safari and Edge on desktop and on phones. The installation guide SHALL name them before the first way to install.

#### Scenario: Read the supported browsers
- **WHEN** an operator reads the requirements in the installation guide
- **THEN** it names the current versions of the four browsers on desktop and on phones
- **AND** it names the rule "Baseline Widely Available" that the build of the client follows

#### Scenario: Read the oldest versions
- **WHEN** a dependency of the client needs a newer version of a browser than the target of the build
- **THEN** the guide names the newer version as the oldest one that the client is built for

#### Scenario: Save an address of a legal page in the oldest versions
- **WHEN** an organizer saves an address for the privacy policy or the imprint on the settings page in Chrome 111, Edge 111 or Safari 16.4, which lack `URL.canParse`
- **THEN** the page checks the address and saves it, as in a current browser

#### Scenario: Sign in with an international domain in the oldest versions
- **WHEN** a person asks for a sign-in link in Chrome 111, Edge 111 or Safari 16.4 with an address whose domain holds letters outside ASCII
- **THEN** the page checks the address and sends the request, as in a current browser

#### Scenario: Read what the tests cover
- **WHEN** an operator reads about browsers in the installation guide
- **THEN** it does not claim that a test covers each browser and says that the automated tests run in Chromium

### Requirement: Tag of a minor version
The image tag `<year>.<minor>` SHALL name the release with the highest version among the public releases of that minor version without a pre-release part. The first such release SHALL create it. No image tag SHALL name the year alone.

#### Scenario: First stable release of a minor version
- **WHEN** the release `2027.1.0` is published and no tag `2027.1` exists
- **THEN** `2027.1` names the index of `2027.1.0` with the same digest
- **AND** `2027.0` stays where it was

#### Scenario: Patch release
- **WHEN** `2027.0` names `2027.0.0` and the release `2027.0.1` is published
- **THEN** `2027.0` names `2027.0.1`
- **AND** the tag `2027.0.0` still names the same digest as before

#### Scenario: Patch release of an older minor version
- **WHEN** `latest` and `2027.1` name `2027.1.0` and the release `2027.0.2` is published
- **THEN** `2027.0` names `2027.0.2`
- **AND** `2027.1` and `latest` still name `2027.1.0`

#### Scenario: Lower patch release published late
- **WHEN** `2027.0` names `2027.0.2` and the release workflow runs for `2027.0.1`, for the first time or again
- **THEN** `2027.0` still names `2027.0.2` and the workflow says that the tag stays there

#### Scenario: Minor versions with the same first digit
- **WHEN** `2027.10.0` is public and the release `2027.1.1` is published
- **THEN** `2027.1` names `2027.1.1` and `2027.10` still names `2027.10.0`

#### Scenario: Pre-release
- **WHEN** the release `2027.1.0-rc.1` is published and no stable release of that minor version exists
- **THEN** no tag `2027.1` exists

#### Scenario: Releases of two minor versions at the same time
- **WHEN** the release workflow runs for `2027.0.2` and for `2027.1.0` at the same time
- **THEN** neither run cancels the move of the other one's tag

### Requirement: Documented choice of an image tag
The installation guide SHALL say which image tag an operator follows for which purpose.

#### Scenario: Compare the tags
- **WHEN** an operator reads the table of image tags in the installation guide
- **THEN** it says that the tag of a full version never moves
- **AND** it says that the tag of a minor version, such as `2027.0`, brings each patch release, which needs no action, and no minor release
- **AND** it says that `latest` also brings minor releases, which may need an action
- **AND** it says that `nightly` suits test instances and not production

#### Scenario: Read what the tag of a minor version misses
- **WHEN** an operator reads in the installation guide about the tag of a minor version
- **THEN** it says that the tag gets no more fixes once a newer minor version is out and that the operator then reads "Before you update" and changes the tag

### Requirement: Documented fix of the runtime
The guide to releases SHALL say that a fix of a package of the runtime in the image is a patch release with a version of its own.

#### Scenario: Read how to publish a fix of the runtime
- **WHEN** a maintainer reads in the guide to releases how to publish a fix of glibc or of the CA certificates in the image
- **THEN** it says that a new commit updates `flake.lock` and raises the patch version, and that nobody publishes another image under an existing version
- **AND** it says that a newer glibc inside the image needs no minor release, unlike a newer glibc that the release archive needs from the host

#### Scenario: Read which tags a release moves
- **WHEN** a maintainer reads the table of jobs in the guide to releases
- **THEN** it names the job that moves the tag of the minor version
- **AND** the guide says that a pre-release leaves this tag and `latest` alone

### Requirement: Answer to a request that Adunata cannot read
When the API refuses a request before a use case runs, because the body or a part of the address does not have the expected form, Adunata SHALL answer with the status of that refusal and the JSON body `{"errors":[]}`. The answer SHALL hold no detail of the software.

#### Scenario: Body with a wrong type
- **WHEN** a signed-in organizer sends `POST /api/gatherings` with a number as `title`
- **THEN** Adunata answers with status 422, the content type `application/json` and the body `{"errors":[]}` and stores nothing

#### Scenario: Body that is no JSON
- **WHEN** a signed-in organizer sends `POST /api/projects` with the content type `application/json` and the body `{`
- **THEN** Adunata answers with status 400 and the body `{"errors":[]}`

#### Scenario: Refusal by a rule
- **WHEN** a signed-in organizer sends a project with an empty name
- **THEN** Adunata answers with status 422 and names the field `name` with the code `required`

### Requirement: Log entry for actions on sign-in, sessions and roles
For each request for a sign-in link, each sign-in, each sign-out and each action of an organizer that lists, grants or revokes the organizer role, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data and no secret. The check of a session that goes with another action SHALL write no entry of its own.

#### Scenario: Sign-in that succeeds
- **WHEN** an organizer signs in with a valid link
- **THEN** the log holds one entry with the name of the action and the status 201, and the entry holds neither the mail address nor the secret of the link

#### Scenario: Check of a session inside an action
- **WHEN** a signed-in organizer grants the role to a member
- **THEN** the log holds one entry for the grant and none for the check of the session

#### Scenario: Request without a session
- **WHEN** a request for the current session arrives without a session
- **THEN** the log holds one entry with the name of the action and the status 401

#### Scenario: Request beyond the limit per address
- **WHEN** someone requests one sign-in link more for the address of an organizer than the limit allows
- **THEN** the log holds one entry with the name of the action and the status 202, and the entry does not hold the mail address

### Requirement: Recommended reverse proxy
The installation guide SHALL recommend a reverse proxy with HTTPS and SHALL say that Adunata does not require one. It SHALL give one complete example of a reverse proxy that serves HTTPS and sets `Strict-Transport-Security`. It SHALL say that Adunata does not set `Strict-Transport-Security`. The example SHALL leave the `Content-Security-Policy` of Adunata as it is.

#### Scenario: Response through the example proxy
- **WHEN** a client requests `/` over HTTPS through a proxy with the configuration of the guide
- **THEN** the response has status 200, one header `Strict-Transport-Security` with a `max-age` and exactly the `Content-Security-Policy` header that Adunata sent, apart from the value of the nonce

#### Scenario: Read whether a proxy is needed
- **WHEN** an operator reads the part about the reverse proxy
- **THEN** it recommends a reverse proxy with HTTPS, says that Adunata also runs without one and names HTTPS, the redirect from HTTP, `Strict-Transport-Security`, compression, an access log, limits for slow and idle connections and a rate limit as tasks that Adunata leaves to it

### Requirement: Documented operation over HTTP
The installation guide SHALL say that an instance can run with a public base URL that uses HTTP, and SHALL name what follows from it.

#### Scenario: Read what follows from HTTP
- **WHEN** an operator reads the part about HTTP
- **THEN** it says that whoever is on the way between browser and Adunata can read and change the pages and can use the personal links and the session of an organizer
- **AND** it says that other web applications on the same host name get the session cookie, whatever their port
- **AND** it says that a browser can warn before it opens a public address over HTTP
- **AND** it says that the buttons that copy text do not work outside `localhost`, because browsers offer the clipboard only over HTTPS
- **AND** it says that the public base URL has to be the address that people open in the browser, because Adunata refuses every change from another address

#### Scenario: Read about a move to HTTPS
- **WHEN** an operator reads the part about HTTP
- **THEN** it says that organizers sign out before the instance moves to HTTPS, because a session that somebody read over HTTP otherwise stays valid until it expires
- **AND** it says that a personal link that somebody read stays valid until a new mail replaces it or an organizer revokes it

#### Scenario: Reach Adunata without a proxy
- **WHEN** an operator sets the listen address and the public base URL as the guide describes for an instance without a reverse proxy
- **THEN** a browser opens the instance at the public base URL through a network address of the host that is no loopback address
- **AND** the guide says for each installation method which address or port to open and that the service itself listens on no port below 1024
- **AND** it says that a published port of a container can bypass the firewall of the host and that nothing limits slow and idle connections without a proxy

### Requirement: Documented rate limit in the reverse proxy
The installation guide SHALL show for nginx how to limit requests for sign-in links per network address. It SHALL call the limit optional and say that Adunata limits the links per organizer without it. It SHALL say that Caddy needs an additional module for such a limit.

#### Scenario: Limit of the example
- **WHEN** one network address sends more requests for a sign-in link through nginx with the example of the guide than the example allows
- **THEN** nginx answers the further ones with status 429 and passes none of them to Adunata
- **AND** a request from another network address reaches Adunata

#### Scenario: Read what people see beyond the limit
- **WHEN** an operator reads the part about the rate limit
- **THEN** it says that the sign-in page shows an error message when the proxy refuses a request
- **AND** it says that the limit also slows down a sender who tries to find out which addresses belong to organizers or members
- **AND** it says that the limit does not hold back a sender who keeps changing the IPv6 address

### Requirement: Log entry of a deletion of expired data
After each run of the deletion of expired data that deleted or cleared at least one row, Adunata SHALL write one log entry with the message `expired data deleted` at the level `info`. The entry SHALL hold the numbers `sessions`, `sign_in_links`, `comments`, `invitations_and_responses`, `pending_changes`, `line_ups_and_links` and `mails`, also those that are zero. "Failed part of a deletion of expired data" says which of them it leaves out after a failure.

#### Scenario: Sessions and comments expired
- **WHEN** two sessions have ended, a gathering with one commented response ended 31 days ago, the default periods apply and the deletion runs
- **THEN** the log holds one entry `expired data deleted` at the level `info` with `sessions` 2, `comments` 1 and 0 in the five other fields

#### Scenario: Next run finds nothing
- **WHEN** the deletion runs again right after a run that deleted data
- **THEN** the log at the level `info` holds no second entry `expired data deleted`

### Requirement: Rows counted by the deletion of expired data
Each number in the entry `expired data deleted` SHALL count rows, and every row that the run deleted or cleared SHALL count in exactly one number. This includes rows that go only because the row they belong to goes. A comment that the run clears SHALL count in `comments`, although its response stays. A comment that goes with its response SHALL NOT count on its own.

#### Scenario: Answered invitation expires
- **WHEN** a gathering with one invitation, its commented response and one mail of the invitation ended 366 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `invitations_and_responses` 2, `mails` 1 and `comments` 0

#### Scenario: Records of an asked member expire with the gathering
- **WHEN** an asked member of a project has a stored decline, a record that a mail named the gathering and an old link, all for a gathering that ended 366 days ago, a later gathering of the project ended 30 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `invitations_and_responses` 3 and `line_ups_and_links` 0

#### Scenario: Project expires
- **WHEN** the last gathering of a project ended 366 days ago, the project has one member in its line-up, one asked member with a link and a stored decline for that gathering, and one mail, the default periods apply and the deletion runs
- **THEN** the entry holds `line_ups_and_links` 2, `invitations_and_responses` 1 and `mails` 1

#### Scenario: Shortlist expires
- **WHEN** the last gathering of a project ended 366 days ago, the project shortlists two members and holds nothing else, the default periods apply and the deletion runs
- **THEN** the entry holds `line_ups_and_links` 2

#### Scenario: Old link to a gathering outside the project
- **WHEN** a project expires while the link of its one asked member still holds an old link to a gathering that is not in the project and has not ended
- **THEN** the entry counts the link and the old link, so `line_ups_and_links` is 2

#### Scenario: Change that a member has yet to hear expires
- **WHEN** one member has yet to hear a change of a gathering, a mail about that change is due, the gathering ended 366 days ago, the default periods apply and the deletion runs
- **THEN** the entry holds `pending_changes` 2, one for the member and one for the due mail

### Requirement: Run that deleted nothing
A run of the deletion of expired data that deleted and cleared no row SHALL write the entry `expired data deleted` at the level `debug` with its numbers at zero, and no such entry at the level `info`.

#### Scenario: Nothing has expired
- **WHEN** no stored data has expired and the deletion runs
- **THEN** a log at the level `info` holds no entry of the run, and a log at the level `debug` holds one entry `expired data deleted` with 0 in all seven fields

### Requirement: Failed part of a deletion of expired data
When the deletion of sessions and sign-in links or the deletion of the other expired data fails or does not take place, the entry `expired data deleted` SHALL hold only the numbers of the part that succeeded and SHALL leave out the fields of the other. The error entry of the failure SHALL stay. When neither part succeeds, Adunata SHALL write no entry `expired data deleted`.

#### Scenario: Settings cannot be used
- **WHEN** one session has ended, the stored value of `retention.comment-days` is invalid and the deletion runs
- **THEN** the log holds the error entries about the settings and one entry `expired data deleted` with `sessions` 1 and `sign_in_links` 0 and without the five other fields

#### Scenario: Sessions cannot be deleted
- **WHEN** the database refuses the deletion of sessions, a gathering with one commented response ended 31 days ago, the default periods apply and the deletion runs
- **THEN** the log holds the error entry about the sessions and one entry `expired data deleted` with `comments` 1 and without `sessions` and `sign_in_links`

#### Scenario: Both parts fail
- **WHEN** the database refuses the deletion of sessions and the settings cannot be read
- **THEN** the log holds the error entries and no entry `expired data deleted`

### Requirement: Content of the entry about deleted data
Besides its time, level, origin in the code and message, the entry `expired data deleted` SHALL hold numbers only. It SHALL hold no name, no mail address, no identifier and no text of the deleted data.

#### Scenario: Comment and names stay out of the log
- **WHEN** the deletion clears the comment "Kuchen" of the member Anna at the gathering Herbstcamp
- **THEN** the entry holds none of these three words, and every field of it except the message is a number

### Requirement: Documented notice of a release
The installation guide SHALL tell operators how they learn of a new release, also of one that fixes a vulnerability.

#### Scenario: Learn of a release with a security fix
- **WHEN** an operator reads the section about updates in the installation guide
- **THEN** it tells the operator to watch the releases of the repository on GitHub and names the choices "Watch", "Custom" and "Releases"
- **AND** it says that the release notes name each vulnerability that the release fixes and that the mail about a patch release can lack them

#### Scenario: Start from the security policy
- **WHEN** an operator follows the link to the updates from `SECURITY.md`
- **THEN** it leads to that section, and `SECURITY.md` does not repeat how to watch the releases

### Requirement: Documented check of the SBOM
The installation guide SHALL show how an operator checks the SBOM of the installed version for known vulnerabilities, with a complete command for a scanner. It SHALL say what the check does not cover.

#### Scenario: Check the installed version
- **WHEN** an operator runs the command from the section about the SBOM on the SBOM file of a release
- **THEN** the scanner reads the crates and the packages of the client from the file and reports their known vulnerabilities

#### Scenario: Find the SBOM of the installed version
- **WHEN** an operator with the release archive, the container or the NixOS module reads that section
- **THEN** it says where the SBOM of the installed version is
- **AND** it says that the SBOM has to be the one of the version that runs and not of the newest one
- **AND** for the container it gives a command that copies the file out of the container that runs and replaces the file of an earlier check

#### Scenario: Scanner on the host
- **WHEN** an operator who scans the host reads that section
- **THEN** it says that such a scan does not replace the check, because it does not see the crates and npm packages inside the binary

#### Scenario: System packages of the image
- **WHEN** an operator with the container reads that section
- **THEN** it says that the scanner of the command skips the system packages of the image, so a result without a finding says nothing about them

#### Scenario: Finding in a package that does not reach the browser
- **WHEN** the scanner reports a package with the scope `excluded`
- **THEN** the section says that the package is not part of the client that browsers load and that a scanner can report it nevertheless
- **AND** it says how to find the scope of the reported version, also for a package whose name starts with `@`

#### Scenario: Check that failed
- **WHEN** the scanner of the command exits with a status other than 0 and 1
- **THEN** the section says that the check failed and says nothing about vulnerabilities

### Requirement: Release notes name fixed vulnerabilities
The release notes SHALL name each vulnerability known to the project that the release fixes, in Adunata or in a dependency that ships with it. The guide to releases SHALL say so and say how a maintainer adds the text to a minor release and to a patch release.

#### Scenario: Fix in a dependency
- **WHEN** a release updates a dependency that ships and the update fixes a known vulnerability
- **THEN** its release notes name the dependency and the identifier of the vulnerability

#### Scenario: Old version left in a build tool
- **WHEN** a release ships a fixed version of a client package and its SBOM still lists the vulnerable version with the scope `excluded`
- **THEN** the guide to releases tells the maintainer to name the vulnerability as fixed

#### Scenario: Patch in nixpkgs without a new version
- **WHEN** a release brings a revision of nixpkgs that patches a vulnerability in a system package of the image and keeps its version
- **THEN** the guide to releases leads the maintainer to the commit that names the vulnerability

#### Scenario: Fix outside the SBOM
- **WHEN** a release brings a version of the Rust standard library or of the code copied from shadcn that fixes a known vulnerability
- **THEN** its release notes name it, and the guide to releases says where a maintainer finds the advisories

#### Scenario: Update that stops short of the fix
- **WHEN** a release updates a dependency to a version that the vulnerability still affects
- **THEN** the guide to releases tells the maintainer not to name the vulnerability as fixed

#### Scenario: Fix in Adunata
- **WHEN** a release fixes a vulnerability in the code of Adunata that has no identifier
- **THEN** its release notes say in a sentence what the vulnerability allowed

#### Scenario: Minor release
- **WHEN** a maintainer reads in the guide to releases how to publish a minor release that fixes a vulnerability
- **THEN** it says that the text goes into the message of the tag

#### Scenario: Patch release
- **WHEN** a maintainer reads in the guide to releases how to publish a patch release that fixes a vulnerability
- **THEN** it says to add the text to the notes of the release on GitHub right after the release is published

#### Scenario: Stable release after a pre-release
- **WHEN** a pre-release fixed a vulnerability of the stable release before it and the stable release of the same version follows
- **THEN** the notes of the stable release name the vulnerability too

#### Scenario: First stable release
- **WHEN** a maintainer publishes the first stable release, which only pre-releases precede
- **THEN** the guide to releases says to compare it with the pre-release before it

#### Scenario: Release without a fixed vulnerability
- **WHEN** a release fixes no known vulnerability
- **THEN** its release notes need no text about vulnerabilities
