# Spec Delta

## MODIFIED Requirements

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
- **WHEN** a mail of a project to Clara that names only her open gatherings waits in the outbox and an organizer reminds the line-up that holds her
- **THEN** the only waiting mail of that project to Clara is the reminder

#### Scenario: Reminder of a project while a mail names a begun gathering
- **WHEN** a mail of a project to Clara that names a begun and an open gathering waits in the outbox and an organizer reminds the line-up that holds her
- **THEN** the only waiting mail of that project to Clara is the one that "Reminder of a project while an earlier mail has not arrived" of `projects` gives

#### Scenario: Action that fails
- **WHEN** an action that would queue a newer mail fails and is rolled back
- **THEN** the earlier mail still waits in the outbox
