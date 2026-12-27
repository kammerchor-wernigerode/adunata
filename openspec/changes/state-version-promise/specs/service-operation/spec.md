# Spec Delta

## ADDED Requirements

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
- **THEN** it says that only the newest release gets fixes, also for vulnerabilities, and that a fix can therefore arrive with a minor release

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
The release process SHALL refuse a release whose commit lacks a migration of the highest earlier stable release or holds it with another content. A minor release SHALL be free to add migrations.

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
- **WHEN** a pull request raises the version and changed a migration of the highest earlier stable release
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
- **THEN** the release is published, and its release notes hold only the generated part

#### Scenario: Second attempt after a draft
- **WHEN** a run left a draft of the release and a maintainer pushes the tag again with another text
- **THEN** the published release holds the text of the tag that was pushed last

## MODIFIED Requirements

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

### Requirement: Documented update steps
The operating documentation SHALL give the steps of an update for each supported way to install Adunata. The steps SHALL keep the settings and the secrets of the instance.

#### Scenario: Update on NixOS
- **WHEN** an operator with the NixOS module reads the section about updates in the installation guide
- **THEN** it gives the commands that update the flake input of Adunata and rebuild the system
- **AND** it says that an input without a tag follows the newest commit on `main` and how to select a release

#### Scenario: Update of the container
- **WHEN** an operator with the container reads that section
- **THEN** it gives the commands that pull the image and recreate the container of Adunata
- **AND** it says that an operator who runs a version tag first changes `image` in the Compose file
- **AND** it says that an update by the tag `latest` does not verify the image, and links to the steps that verify a digest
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
