## MODIFIED Requirements

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled until an organizer deletes it. Adunata SHALL inform by mail every member who has a notified invitation at the gathering and every member to whom a mail of a project named the gathering, also an inactive one, once per member, and no member who is taken out there. A member who is neither notified nor named SHALL get no mail.

#### Scenario: Not notified member gets no cancellation
- **WHEN** an organizer cancels a gathering with one notified and one not notified invitation, and no mail of a project named the gathering to the member of the second one
- **THEN** Adunata queues the cancellation mail for the notified member only

#### Scenario: Notified inactive member gets the cancellation
- **WHEN** an organizer cancels a gathering in a project at which a notified member stands who was deactivated since
- **THEN** Adunata queues the cancellation mail for that member

#### Scenario: Asked member gets the cancellation
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering "Probenwochenende" to the asked member Clara, who has no invitation there, and an organizer cancels "Probenwochenende"
- **THEN** the outbox holds one new mail for Clara that belongs to her as a member and carries no reference, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and the calendar file that the cancellation mail of a notified member at the gathering carries

#### Scenario: Named member with an invitation that is not notified
- **WHEN** a mail of a project named the gathering to Clara, her invitation there is not notified and not taken out, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara without a reference

#### Scenario: One mail per member
- **WHEN** mails of two projects named the gathering to Clara, a mail of a project named it to Mia, who also has a notified invitation there, and an organizer cancels the gathering
- **THEN** the outbox holds exactly one new cancellation mail for Clara and exactly one for Mia, and Mia's mail carries the reference of her invitation

#### Scenario: Taken out member gets no cancellation
- **WHEN** a mail of a project named the gathering to Clara, she is taken out at the gathering, whether by hand or by leaving a line-up, and an organizer cancels the gathering
- **THEN** the outbox holds no new mail for Clara

#### Scenario: Inactive asked member gets the cancellation
- **WHEN** a mail of a project named the gathering to Clara, she was deactivated since, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara

#### Scenario: Gathering left the project after the mail
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering to Clara, the gathering then left that project and an organizer cancels it
- **THEN** the outbox holds one new cancellation mail for Clara

### Requirement: Outbox after deleting a gathering
When an organizer deletes a gathering, Adunata SHALL delete every mail about its invitations in the outbox except a cancellation mail that still waits, which SHALL stay and go out.

#### Scenario: Waiting mail of the invitations goes
- **WHEN** an invitation mail or a reminder of the gathering still waits in the outbox and an organizer deletes the gathering, whether it is open or was cancelled after the mail was queued
- **THEN** that mail is no longer in the outbox

#### Scenario: Waiting cancellation mail of a cancelled gathering stays
- **WHEN** an organizer cancels a gathering, deletes it before the cancellation mail is sent, and the cancellation mail to a notified member and the one to an asked member still wait
- **THEN** both cancellation mails stay in the outbox without a reference, the delivery sends both, and the deletion queues no other mail

### Requirement: Mail on deleting an open gathering
Deleting a gathering that is neither cancelled nor ended SHALL queue the cancellation mail for every member a cancellation of the gathering would reach, with the texts and the calendar file a cancellation of the gathering would send. The calendar file SHALL carry `STATUS:CANCELLED` and a `SEQUENCE` one higher than before. The mail SHALL belong to the member and to no invitation, so it stays in the outbox after the gathering is gone and is delivered.

#### Scenario: Notified members get the cancellation mail
- **WHEN** an organizer deletes an open, never changed gathering "Probenwochenende" with two notified invitations, one invitation not notified yet and one member taken out, and no mail of a project named it
- **THEN** the outbox holds exactly two new mails, one for each notified member, each belonging to its member and without a reference, with the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering, `STATUS:CANCELLED` and `SEQUENCE:1`

#### Scenario: Asked members get the cancellation mail
- **WHEN** an organizer deletes an open gathering with one notified invitation of Mia, where mails of two projects named the gathering to the asked member Clara and a mail of a project named it to Mia too
- **THEN** the outbox holds exactly two new mails, one for Mia and one for Clara, each without a reference and with a calendar file with `STATUS:CANCELLED`

#### Scenario: Mail survives the deletion and is sent
- **WHEN** the deletion of an open gathering has queued a cancellation mail and the delivery runs afterwards
- **THEN** the mail is delivered to the member

#### Scenario: No mail for a cancelled gathering
- **WHEN** an organizer deletes a gathering that is cancelled
- **THEN** the outbox holds no new mail

#### Scenario: No mail for an ended gathering
- **WHEN** an organizer deletes a gathering whose last day lies in the past and that has notified invitations
- **THEN** the outbox holds no new mail

#### Scenario: No mail through a line-up alone
- **WHEN** an organizer deletes an open gathering of a project where a member of the line-up has an invitation that is not notified and to whom no mail of a project named the gathering
- **THEN** that member gets no mail
