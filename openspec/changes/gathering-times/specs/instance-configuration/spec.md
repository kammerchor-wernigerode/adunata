# Spec Delta

## MODIFIED Requirements

### Requirement: Time zone of the instance
The operator SHALL set the time zone of the instance as an IANA name. Adunata SHALL refuse to start without it, with a name it does not know or with a name that the capability `gatherings` does not accept for a time of a gathering.

#### Scenario: Unknown time zone
- **WHEN** an operator starts Adunata with the time zone `Europe/Wernigerode`
- **THEN** Adunata names the setting as invalid among all other problems and exits before it touches the database

#### Scenario: Time zone without a city
- **WHEN** an operator starts Adunata with the time zone `CET`
- **THEN** Adunata names the setting as invalid and exits before it touches the database
