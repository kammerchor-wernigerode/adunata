# Spec Delta

## MODIFIED Requirements

### Requirement: The second page tells a technical person what running Adunata needs
The second page SHALL list what an instance needs, recommend a reverse proxy with HTTPS, name the ways to install Adunata and name its license. It SHALL link to the installation guide, to the reference of the settings and to the issues of the repository. It SHALL link back to the first page. On the published site, the links to the guides SHALL name the commit of the latest stable release, or the branch `main` while no stable release exists.

#### Scenario: A technical person reads the second page
- **WHEN** a reader opens the second page
- **THEN** it lists a Linux server, PostgreSQL, a web address and a mail server as what an instance needs
- **AND** it recommends a reverse proxy with HTTPS and does not list it as a need
- **AND** it links to the installation guide and to the reference of the settings in the repository

#### Scenario: The guides change after a release
- **WHEN** `main` describes a setting that the latest stable release does not have
- **THEN** the links on the published site lead to the guides of that release

#### Scenario: A new stable release
- **WHEN** a new stable release is published
- **THEN** the links lead to the guides of the new release without a further step by a person

#### Scenario: A technical person wants to know what Adunata is
- **WHEN** a reader follows the link back in the head of the second page
- **THEN** the first page opens
