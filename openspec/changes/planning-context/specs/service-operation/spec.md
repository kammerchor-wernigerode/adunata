# Spec Delta

## ADDED Requirements

### Requirement: Log entry for each action on gatherings and projects
For each action of an organizer that reads one gathering or one project, that creates, changes, cancels or deletes a gathering and that creates, changes or deletes a project, Adunata SHALL write one log entry that names the action and the status of its answer. The entry SHALL contain no personal data and no secret. What follows inside the action, such as queuing the cancellation mails, SHALL write no entry of its own.

#### Scenario: Gathering created
- **WHEN** an organizer creates a gathering
- **THEN** the log holds one entry with the name of the action and the status 201, and the entry holds neither the title nor a place

#### Scenario: Cancellation with mails
- **WHEN** an organizer cancels a gathering with three notified members
- **THEN** the log holds one entry for the cancellation and none for the mails

#### Scenario: List of gatherings
- **WHEN** an organizer reads the list of gatherings, the list of projects, the counts of a gathering or the check of a join
- **THEN** this requirement demands no log entry for it

#### Scenario: Refused change
- **WHEN** an organizer changes a gathering that has ended
- **THEN** the log holds one entry with the name of the action and the status 422

### Requirement: Identifier for a technical error on gatherings and projects
When an action that creates, changes, cancels or deletes a gathering or that creates, changes or deletes a project fails for a technical reason, Adunata SHALL store nothing of the action, SHALL answer with status 500 and a body that holds only a unique identifier, and SHALL write one log entry with that identifier. The entry SHALL hold neither the message of the database nor personal data. The same SHALL hold when the failure happens while invitations, line-ups or mails follow the action.

#### Scenario: Database fails while a gathering is cancelled
- **WHEN** an organizer cancels a gathering and the database fails while the cancellation mails are queued
- **THEN** the gathering is not cancelled, the outbox holds no new mail, the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier

#### Scenario: Database fails while a project is read
- **WHEN** an organizer reads a project and the database fails
- **THEN** the answer has status 500 and holds only an identifier, and the log holds one entry with the same identifier
