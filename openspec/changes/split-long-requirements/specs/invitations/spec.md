## MODIFIED Requirements

### Requirement: Remind pending members
An organizer SHALL be able to remind every member of a gathering who has not answered. The recipients SHALL be every invitation of the gathering that has no response and whose link is active, including invitations whose mail failed for good and invitations of deactivated members. A tentative answer SHALL count as an answer.

#### Scenario: Remind pending members
- **WHEN** a gathering has one accepted, one tentative and two pending invitations with active links and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the two pending members only and reports a count of 2

#### Scenario: Old link after a reminder
- **WHEN** a member opens the link they held before a reminder
- **THEN** Adunata shows that the link is no longer valid, and the link in the reminder opens the response form

#### Scenario: Revoked link is skipped
- **WHEN** a pending invitation has a revoked link and an organizer reminds the pending members
- **THEN** Adunata queues no reminder for it and its link stays revoked

#### Scenario: Failed mail is included
- **WHEN** the invitation mail of a pending member failed for good and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for that member

#### Scenario: Nobody to remind
- **WHEN** every invited member has answered and an organizer reminds the pending members
- **THEN** Adunata queues no mail and reports a count of 0

#### Scenario: Closed gathering
- **WHEN** an organizer reminds the pending members of a gathering that is cancelled or has ended
- **THEN** Adunata refuses with the same error as for a resend, changes no link and queues no mail

#### Scenario: Gathering has begun
- **WHEN** the first day of a gathering that is not cancelled is today in the time zone of the instance and an organizer reminds its pending members
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"begun"}]}`, changes no link and queues no mail

#### Scenario: Day before the first day
- **WHEN** the first day of a gathering is tomorrow in the time zone of the instance and an organizer reminds its pending members
- **THEN** Adunata queues a reminder for each of them

#### Scenario: Invite and resend after the first day
- **WHEN** a gathering has begun and has not ended and an organizer invites a member or resends an invitation
- **THEN** Adunata accepts and queues the mail

#### Scenario: Second reminder
- **WHEN** an organizer reminds the pending members twice
- **THEN** Adunata queues a reminder each time

### Requirement: Calendar file with invitation and reminder
The invitation mail, a resent invitation mail and the reminder mail SHALL carry the calendar file of the gathering as the attachment `gathering.ics`. The file SHALL be the one the response page offers, built the same way, and SHALL show the gathering as it is in the transaction that queues the mail.

#### Scenario: Invitation carries the file
- **WHEN** an organizer invites a member to a gathering that was changed twice
- **THEN** the queued mail carries a calendar file that equals the file the response page would serve for that gathering at that moment, with `SEQUENCE:2`, `STATUS:CONFIRMED` and no `METHOD`, `ORGANIZER` or `ATTENDEE`

#### Scenario: Reminder to a pending member
- **WHEN** an organizer reminds a member who has not answered
- **THEN** the reminder mail carries the calendar file of the gathering, although the response page offers that member no file

#### Scenario: Sentence next to the link
- **WHEN** Adunata queues an invitation mail for a member whose language is German
- **THEN** the plain text part and the HTML part each hold, directly after the personal link, the German sentence that the attached file adds the gathering to a calendar and that saving it does not answer the invitation

#### Scenario: Resent invitation
- **WHEN** an organizer resends an invitation
- **THEN** the new mail carries the calendar file of the gathering as it is at that moment

## ADDED Requirements

### Requirement: Reminder replaces the link
For each recipient Adunata SHALL store a new secret in place of the old one and queue a reminder mail, all in one transaction, so the old link stops working.

#### Scenario: New secret with each reminder
- **WHEN** an organizer reminds a pending member
- **THEN** Adunata stores a new secret in place of the old one and queues a reminder mail in one transaction, so the old link stops working

### Requirement: Count of queued reminders
Adunata SHALL report how many reminders it queued.

#### Scenario: Count reported
- **WHEN** an organizer reminds the pending members
- **THEN** Adunata reports how many reminders it queued

### Requirement: No reminder for a closed gathering
Adunata SHALL refuse a reminder for a gathering that is cancelled or has ended.

#### Scenario: Reminder refused for a closed gathering
- **WHEN** an organizer sends a reminder for a gathering that is cancelled or has ended
- **THEN** Adunata refuses it

### Requirement: No reminder once the gathering has begun
Adunata SHALL refuse a reminder once the first day of the gathering has begun in the time zone of the instance, the same moment from which the link shows the response without a form, with status 422 and the error code `begun` on the field `gathering`.

#### Scenario: Reminder refused after the start
- **WHEN** the first day of a gathering has begun in the time zone of the instance and an organizer sends a reminder
- **THEN** Adunata refuses it with status 422 and the error code `begun` on the field `gathering`

### Requirement: Reminders leave no record
Adunata SHALL record no time of a reminder and SHALL allow a second reminder.

#### Scenario: Nothing recorded
- **WHEN** an organizer sends a reminder
- **THEN** Adunata records no time of the reminder

#### Scenario: Further reminder allowed
- **WHEN** an organizer has sent a reminder
- **THEN** Adunata allows a second reminder

### Requirement: Calendar file for every invited member
Every invited member SHALL receive the calendar file with these mails, whatever the member answered.

#### Scenario: File regardless of the answer
- **WHEN** Adunata queues one of these mails for an invited member
- **THEN** the mail carries the calendar file, whatever the member answered

### Requirement: Sentence about the calendar file in the mail
Directly after the personal link, both the plain text part and the HTML part of these mails SHALL say in one sentence in the member's language that the attached file adds the gathering to a calendar and that saving it does not answer the invitation.

#### Scenario: Sentence after the link in both parts
- **WHEN** Adunata queues one of these mails
- **THEN** the plain text part and the HTML part each say, directly after the personal link, in one sentence in the member's language that the attached file adds the gathering to a calendar and that saving it does not answer the invitation
