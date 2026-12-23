# Spec Delta

## ADDED Requirements

### Requirement: Contact mail address in mail
Adunata SHALL use the contact mail address of the instance as the address for answers to its mails, as the capability `mail-delivery` requires. The configuration reference SHALL say that answers to a mail go to this address and that only organizers should read it.

#### Scenario: Operator reads the configuration reference
- **WHEN** an operator reads the row of `ADNT_CONTACT_MAIL` in `docs/operating/configuration.md`
- **THEN** it says that answers to a mail of Adunata go to this address, that only organizers should read it, because an answer can quote a personal link, and that the page of an invalid personal link shows it publicly

## MODIFIED Requirements

### Requirement: Contact mail address
The operator SHALL be able to set one contact mail address of the instance through the setting `mail` in the table `contact`, whose variable is `ADNT_CONTACT_MAIL`. The setting SHALL be optional. Adunata SHALL refuse to start with status 78 when the setting holds no valid mail address or an address with characters outside ASCII before the at sign, and report it together with every other problem. The route `GET /api/legal-links` SHALL return the address as `contactMail` without a sign-in when it is set and omit the field when it is not.

#### Scenario: Address set
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=orga@example.org`
- **THEN** `GET /api/legal-links` without a session answers with status 200 and a body whose `contactMail` is `orga@example.org`

#### Scenario: Address not set
- **WHEN** neither the environment nor the configuration file sets the contact mail address, or the configuration file sets `mail` in the table `contact` to an empty string
- **THEN** Adunata starts and the body of `GET /api/legal-links` has no field `contactMail`

#### Scenario: Invalid address
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=not an address`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_CONTACT_MAIL` among all other problems

#### Scenario: Characters outside ASCII before the at sign
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=büro@example.org`
- **THEN** Adunata exits with status 78 before it touches the database, with a message that names `ADNT_CONTACT_MAIL`

#### Scenario: International domain
- **WHEN** an operator starts Adunata with `ADNT_CONTACT_MAIL=orga@bücher.example`
- **THEN** `GET /api/legal-links` returns `contactMail` as `orga@bücher.example`

#### Scenario: Address from the configuration file
- **WHEN** the configuration file sets `mail = "orga@example.org"` in the table `contact`
- **THEN** `GET /api/legal-links` returns `contactMail` as `orga@example.org`
