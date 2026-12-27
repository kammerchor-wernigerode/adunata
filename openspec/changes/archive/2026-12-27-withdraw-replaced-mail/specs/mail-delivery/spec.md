# Spec Delta

## ADDED Requirements

### Requirement: Newer mail withdraws waiting mail
When an action queues an invitation mail or a reminder of a gathering to a member, Adunata SHALL delete every mail to that member about the same invitation that still waits in the outbox. When an action queues a mail of a project to a member, Adunata SHALL delete every waiting mail of that project to that member. Both SHALL happen in the transaction that queues the newer mail.

#### Scenario: Reminder while the invitation mail waits
- **WHEN** the invitation mail to Clara still waits in the outbox and an organizer reminds the pending members of the gathering
- **THEN** the outbox holds the reminder to Clara and no longer holds her invitation mail

#### Scenario: Resend while two mails wait
- **WHEN** an invitation is resent twice while the mail server is down
- **THEN** the outbox holds exactly one waiting mail about that invitation, and its link opens the response form

#### Scenario: Mail of a project to one of two members
- **WHEN** mails of the project "Passion" to Mia and to Ben wait in the outbox and an organizer sends a newer mail of the project to Mia only
- **THEN** the outbox holds the newer mail to Mia, no longer holds her earlier mail and still holds the mail to Ben

#### Scenario: Reminder of a project
- **WHEN** a mail of a project to Clara waits in the outbox and an organizer reminds the line-up that holds her
- **THEN** the only waiting mail of that project to Clara is the reminder

#### Scenario: Action that fails
- **WHEN** an action that would queue a newer mail fails and is rolled back
- **THEN** the earlier mail still waits in the outbox

### Requirement: Mails that a newer mail leaves alone
A newer mail SHALL withdraw no mail that the mail server accepted or that Adunata marked as failed. It SHALL withdraw no mail to the member about another invitation or another project and no mail without a reference to an invitation or a project.

#### Scenario: Sent and failed mail
- **WHEN** the outbox holds a sent and a failed mail about an invitation and an organizer resends the invitation
- **THEN** both entries stay in the outbox next to the new mail

#### Scenario: Mail about something else
- **WHEN** an invitation mail to another gathering, a mail of a project and a sign-in mail to the same member wait and an organizer resends an invitation to that member
- **THEN** these three mails still wait

### Requirement: Withdrawal during a delivery
When the delivery of a mail is in progress, an action that withdraws the mail SHALL wait until that attempt ends. The mail SHALL stay as sent if the mail server accepted it, and SHALL be deleted if it would wait for another attempt.

#### Scenario: Attempt succeeds
- **WHEN** an organizer resends an invitation while Adunata delivers the earlier mail about it and the mail server accepts that mail
- **THEN** the resend ends after the attempt, and the outbox holds the earlier mail as sent and the new mail as waiting

#### Scenario: Attempt fails
- **WHEN** an organizer resends an invitation while Adunata delivers the earlier mail about it and the attempt fails with the mail still waiting
- **THEN** the resend ends after the attempt, and the outbox holds only the new mail about that invitation

### Requirement: Change of a recipient during a withdrawal
A change of the name or address of a recipient that is saved while an action that withdraws mail waits for a delivery, or that waits for such an action, SHALL reach the newer mail. This does not cover a change that still waits when a second action withdraws that newer mail and queues another one, or when the delivery of the newer mail starts.

#### Scenario: Address changes while the action waits
- **WHEN** a reminder to Anna and Ben waits for a delivery to Anna and an organizer saves a new address for Ben meanwhile
- **THEN** the reminder to Ben goes to the new address

#### Scenario: Change of the address waits for the action
- **WHEN** a reminder to Anna and Ben has withdrawn the waiting mail to Anna and still waits for a delivery to Ben, and an organizer saves a new address for Anna, and no delivery of the reminder to Anna starts before the save ends
- **THEN** the save ends after the reminder is stored, and the reminder to Anna goes to the new address
