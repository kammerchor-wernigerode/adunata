# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
