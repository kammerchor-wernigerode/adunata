# Spec Delta

## ADDED Requirements

### Requirement: Migrations that wait for a minor release
A migration that removes what the previous minor release still uses, or that refuses what it writes, SHALL name the minor release from which it runs. A release SHALL run it only if its own major and minor version is not below the named one. No release at or above the named one SHALL be built without it.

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

#### Scenario: Higher major version instead
- **WHEN** a migration names the minor release 2.3 and the release after 2.2 is 3.0
- **THEN** the release 3.0 applies the migration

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
A stable release, whatever its patch version, SHALL work on a database that a release of the next minor version migrated. The next minor version is the one of the next release that raises major or minor. The newer release SHALL afterwards start on that database and read what the older one wrote.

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
- **THEN** the guide says that every patch release of the previous minor version works on the database, that a step to a higher major version counts as one minor step and that nothing is promised for older ones, even if they start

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
