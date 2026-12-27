# Spec Delta

## ADDED Requirements

### Requirement: Cancellation withdraws waiting mail about the invitation
When the cancellation of a gathering queues a cancellation mail to a member with an invitation there, Adunata SHALL delete the invitation mail and the reminder about that invitation that still wait in the outbox, in the same transaction. The member SHALL get the cancellation mail also when no earlier mail about the gathering arrived. A waiting mail of a project that names the gathering SHALL stay.

#### Scenario: Invitation mail and reminder wait
- **WHEN** an invitation mail or a reminder about a gathering to Clara still waits in the outbox and an organizer cancels the gathering
- **THEN** the outbox holds one waiting mail about her invitation, the cancellation mail

#### Scenario: Invitation mail already sent
- **WHEN** the invitation mail to Clara was sent and an organizer cancels the gathering
- **THEN** the sent entry stays in the outbox next to the waiting cancellation mail

#### Scenario: Member asked through a project
- **WHEN** a mail of a project that names the gathering to the asked member Clara still waits, she has no invitation there and an organizer cancels the gathering
- **THEN** the outbox holds the cancellation mail to Clara and still holds the mail of the project
