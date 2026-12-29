# Spec Delta

## MODIFIED Requirements

### Requirement: Mails in the export
`mails` SHALL hold every stored message to the member. Each SHALL hold `state`, `about`, `queuedAt`, `attempts`, `plannedAttemptAt`, `sentAt`, `failedAt`, `linkExpiresAt`, `recipientName`, `recipientAddress`, `subject` and `calendar`. `state` SHALL be `waiting`, `sent` or `failed`. `about` SHALL be `invitation/<id>` or `project/<id>`, with an id that the file holds under `invitations` or `projects`, `sign-in/<id>` with the id of the member for a sign-in mail, or `null`.

#### Scenario: Waiting mail
- **WHEN** an invitation to the member with the id 7 waits in the outbox with a calendar file
- **THEN** the entry holds `"state": "waiting"`, `"about": "invitation/7"`, the name and address of the recipient, the subject and the text of the calendar file

#### Scenario: Sent mail
- **WHEN** a mail about a project was sent at the second attempt
- **THEN** the entry holds `"state": "sent"`, `"attempts": 2` and `sentAt`, and `recipientName`, `recipientAddress`, `subject` and `calendar` are `null`

#### Scenario: Sign-in mail
- **WHEN** a sign-in mail to the organizer whose member id is 5 was sent
- **THEN** the entry holds `"about": "sign-in/5"` and the time at which its link expires in `linkExpiresAt`

#### Scenario: Sign-in mail of an earlier release
- **WHEN** the outbox holds a sign-in mail that a release without this reference queued
- **THEN** the entry holds `"about": null` and the time at which its link expires in `linkExpiresAt`
