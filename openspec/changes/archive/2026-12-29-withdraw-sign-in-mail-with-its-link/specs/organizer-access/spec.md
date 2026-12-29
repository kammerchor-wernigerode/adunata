# Spec Delta

## ADDED Requirements

### Requirement: Waiting sign-in mail goes with its link
When a member loses the organizer role or an organizer gets a new mail address, Adunata SHALL delete every sign-in mail to the member that still waits in the outbox, in the transaction that deletes the unused sign-in links of the member. A change that keeps the links SHALL keep the mail. A sign-in mail that an earlier release queued without the reference `sign-in/<id>` MAY stay.

#### Scenario: Role revoked during an outage
- **WHEN** an organizer requests a sign-in link while the mail server is unreachable, another organizer revokes the role of the first and the mail server comes back within one hour of the request
- **THEN** the outbox holds no sign-in mail to the first organizer after the revocation, and the mail server receives none

#### Scenario: Several waiting mails
- **WHEN** three sign-in mails to an organizer wait and another organizer revokes the role of the first
- **THEN** the outbox holds none of the three

#### Scenario: Organizer deactivated
- **WHEN** a sign-in mail to an organizer waits and another organizer deactivates the first
- **THEN** the outbox no longer holds the mail

#### Scenario: Address changed
- **WHEN** a sign-in mail to an organizer waits and another organizer saves a new mail address for the first
- **THEN** the outbox no longer holds the mail, and neither the old nor the new address receives it

#### Scenario: Deactivated with a new address in one save
- **WHEN** a sign-in mail and an invitation mail to an organizer wait and another organizer deactivates the first and changes the mail address in the same save
- **THEN** the outbox no longer holds the sign-in mail and still holds the invitation mail for the new address

#### Scenario: Only the name or the case of the address changes
- **WHEN** a sign-in mail to an organizer waits and an organizer changes the last name of the first or only the case of letters in the mail address
- **THEN** the mail still waits, and its link works

#### Scenario: Last organizer keeps the role
- **WHEN** a sign-in mail to the only active organizer waits and an organizer tries to revoke that role or to deactivate that member
- **THEN** Adunata refuses, the mail still waits and its link works

#### Scenario: Change that fails
- **WHEN** a revocation of the role, a deactivation or a change of the mail address fails and is rolled back while a sign-in mail to the member waits
- **THEN** the mail still waits, and its link works

#### Scenario: Role returns
- **WHEN** the role of an organizer with a waiting sign-in mail is revoked and granted again and the organizer requests a new sign-in link
- **THEN** the outbox holds exactly one waiting sign-in mail to the organizer, and its link works
