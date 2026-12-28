# Spec Delta

## ADDED Requirements

### Requirement: Withdrawal of sign-in mail
When Adunata withdraws the sign-in mail of a member, it SHALL delete only sign-in mail to that member that still waits. A mail that the mail server accepted or that Adunata marked as failed SHALL stay, and so SHALL every other mail.

#### Scenario: Other mail to the member
- **WHEN** a sign-in mail, an invitation mail, a reminder, a cancellation and a mail of a project to the same organizer wait and the role of the organizer is revoked
- **THEN** the outbox no longer holds the sign-in mail and still holds the other four as waiting

#### Scenario: Sent and failed sign-in mail
- **WHEN** the outbox holds a sent and a failed sign-in mail to an organizer whose role is revoked
- **THEN** both entries stay in the outbox

#### Scenario: Sign-in mail to another organizer
- **WHEN** sign-in mails to two organizers wait and the role of one of them is revoked
- **THEN** the sign-in mail to the other one still waits

### Requirement: Withdrawal of sign-in mail during a delivery
A withdrawal of sign-in mail SHALL wait for a delivery of that mail in progress, as "Withdrawal during a delivery" says. A revocation of the organizer role SHALL not wait for the delivery of any other mail.

#### Scenario: Attempt succeeds
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the mail server accepts that mail
- **THEN** the revocation ends after the attempt, and the outbox holds the mail as sent

#### Scenario: Attempt fails
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the attempt fails with the mail still waiting
- **THEN** the revocation ends after the attempt, and the outbox no longer holds the mail

#### Scenario: Delivery of another mail
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers an invitation mail to the other one
- **THEN** the revocation ends before the attempt does
