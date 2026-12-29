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
A withdrawal of sign-in mail SHALL wait for a delivery of that mail in progress, as "Withdrawal during a delivery" says. A revocation of the organizer role SHALL itself lock no other mail and wait for the delivery of none. It MAY wait for another action that holds the sign-in mail, a sign-in link of the member or the organizer roles, also while that action waits for a delivery.

#### Scenario: Attempt succeeds
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the mail server accepts that mail
- **THEN** the revocation ends after the attempt, and the outbox holds the mail as sent

#### Scenario: Attempt fails
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers the sign-in mail to the other one and the attempt fails with the mail still waiting
- **THEN** the revocation ends after the attempt, and the outbox no longer holds the mail

#### Scenario: Delivery of another mail
- **WHEN** an organizer revokes the role of another organizer while Adunata delivers an invitation mail to the other one and no other action holds the sign-in mail to the other one, a sign-in link of the other one or the organizer roles
- **THEN** the revocation ends before the attempt does

#### Scenario: Save that asks about a working link
- **WHEN** the only unused sign-in link of an organizer works and its mail was sent, a save of a new address for that organizer waits for the delivery of an invitation mail before it asks about new links, and another organizer revokes the role
- **THEN** the revocation ends before the attempt does

## MODIFIED Requirements

### Requirement: Waiting mail follows the member
While a mail to a member waits in the outbox, Adunata SHALL send it to the address and with the name that the member has at the time of the delivery. This SHALL also hold for a mail about a gathering or a project that an action queues while the address or the name changes. A sign-in mail that Adunata withdraws, as "Withdrawal of sign-in mail" says, SHALL go to no address. A mail that the mail server accepted or that Adunata marked as failed SHALL stay as it is. When a delivery has started before the change is saved, that attempt MAY still use the old address and name.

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
- **WHEN** an organizer invites Clara, who has no earlier mail, to a gathering, and another organizer saves a new address for Clara before the invitation is stored
- **THEN** both actions succeed, and the outbox holds the invitation mail to Clara with the new address

#### Scenario: Address changes while a first mail of a project is queued
- **WHEN** an organizer asks Mia, who has no earlier mail, to join a project, and another organizer saves a new address for Mia before the mail is stored
- **THEN** both actions succeed, and the outbox holds the mail of the project to Mia with the new address

#### Scenario: Mail queued while a change of the address is being saved
- **WHEN** a new address of Clara is being saved and an organizer invites her to a gathering before the save ends
- **THEN** the invitation waits for the save, and the outbox holds the invitation mail with the new address

#### Scenario: Two actions during one change
- **WHEN** a new address for Clara waits for an action that queues a mail to her, and a second action queues another mail to her before the save ends
- **THEN** the outbox holds both mails with the new address once all three have ended

#### Scenario: Address changes during a cancellation
- **WHEN** an organizer cancels a gathering to which Clara was invited by mail, and another organizer saves a new address for Clara before the cancellation is stored
- **THEN** both actions succeed, and the outbox holds the cancellation mail to Clara with the new address

#### Scenario: Sign-in mail and a new address
- **WHEN** a sign-in mail and an invitation mail to an organizer wait and another organizer saves a new mail address for the first
- **THEN** Adunata delivers the invitation mail to the new address and the sign-in mail to no address
