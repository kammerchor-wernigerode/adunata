# Spec Delta

## ADDED Requirements

### Requirement: Contact mail address in mail
Adunata SHALL use the contact mail address of the instance as the address for answers to its mails, as the capability `mail-delivery` requires. The configuration reference SHALL say that answers to a mail go to this address.

#### Scenario: Operator reads the configuration reference
- **WHEN** an operator reads the row of `ADNT_CONTACT_MAIL` in `docs/operating/configuration.md`
- **THEN** it says that answers to a mail of Adunata go to this address and that the page of an invalid personal link shows it publicly
