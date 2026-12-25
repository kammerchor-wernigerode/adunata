# Spec Delta

## ADDED Requirements

### Requirement: Changeable settings of the NixOS module
The option of the NixOS module for each setting that the capability instance-settings calls changeable SHALL have no default. The module SHALL set the variable of such a setting only when the operator sets its option. A value set there SHALL lock the setting.

#### Scenario: No option set
- **WHEN** an operator sets none of the seven options
- **THEN** the unit of the service sets none of their variables, `ADNT_LOCALIZATION_DEFAULT_LANGUAGE` included, and organizers can change all seven settings

#### Scenario: Default language set
- **WHEN** an operator sets `services.adunata.localization.defaultLanguage` to `de`
- **THEN** the unit sets `ADNT_LOCALIZATION_DEFAULT_LANGUAGE` to `de` and the page "Settings" shows the language as locked
