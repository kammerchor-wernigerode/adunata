# Spec Delta

## ADDED Requirements

### Requirement: Waiting mail follows the member
While a mail to a member waits in the outbox, Adunata SHALL send it to the address and with the name that the member has at the time of the delivery. A mail that the mail server accepted or that Adunata marked as failed SHALL stay as it is. A mail that an action queues in the same moment in which the address or the name changes MAY keep the old one.

#### Scenario: Address changed while the mail server is down
- **WHEN** an invitation mail to a member waits because the mail server is unreachable, an organizer changes the mail address of the member and the mail server comes back
- **THEN** Adunata delivers the mail to the new address and no mail to the old one

#### Scenario: Name changed while a mail waits
- **WHEN** a mail to a member waits and an organizer changes the last name of the member
- **THEN** the delivered mail names the recipient with the new name

#### Scenario: Other members
- **WHEN** an organizer changes the mail address of a member while mails to that member and to another member wait
- **THEN** the mail to the other member still goes to the address of the other member

#### Scenario: Change that fails
- **WHEN** a change of the mail address of a member fails and is rolled back while a mail to the member waits
- **THEN** the mail still goes to the old address

#### Scenario: Mail queued while the address changes
- **WHEN** an action queues a mail to a member and has not finished when an organizer changes the mail address of the member
- **THEN** the mail may go to the old address, so a personal link in it may reach the mailbox that the organizer replaced
