# Spec Delta

## ADDED Requirements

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
- **WHEN** an operator sets `services.adunata.configFile` and sets `services.adunata.http.trustedProxies` to an empty list
- **THEN** the evaluation of the configuration fails, and the message names `ADNT_HTTP_TRUSTED_PROXIES`

#### Scenario: No file named
- **WHEN** an operator leaves `services.adunata.configFile` unset
- **THEN** the unit of the service sets no `ADNT_CONFIG_FILE` and loads no credential for it

### Requirement: Retention periods of the NixOS module
The options of the NixOS module for the retention periods SHALL have no default, so that the periods in the configuration file apply when the options are unset.

#### Scenario: Retention periods in the file
- **WHEN** the file sets `comment-days` in the table `retention` to `never` and the operator leaves `services.adunata.retention.commentDays` unset
- **THEN** the unit of the service sets no `ADNT_RETENTION_COMMENT_DAYS`, and Adunata keeps the comments
