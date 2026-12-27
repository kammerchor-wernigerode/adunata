# Spec Delta

## ADDED Requirements

### Requirement: Resend a cancellation
An organizer SHALL be able to send the cancellation of a gathering again to the member of a notified invitation through `POST /api/invitations/{id}/cancellation-mail`, also to an inactive member. Adunata SHALL build the mail from the current data of the gathering and the member, with the subject, texts and calendar file of a cancellation mail. The mail SHALL carry the reference to the invitation.

#### Scenario: Cancellation goes out again
- **WHEN** the cancellation mail to Clara for the cancelled gathering "Probenwochenende" failed for good and an organizer sends `POST /api/invitations/{id}/cancellation-mail` for her invitation
- **THEN** the answer has status 204 and the outbox holds one new waiting mail for Clara with the reference of her invitation, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering and `STATUS:CANCELLED`

#### Scenario: State of the newest mail
- **WHEN** an organizer has resent a failed cancellation and requests the overview of the gathering
- **THEN** the row of the member carries the state of the resent mail, which is waiting at first and failed once that mail fails for good

#### Scenario: Inactive member
- **WHEN** the member of a notified invitation was deactivated and an organizer resends the cancellation
- **THEN** the outbox holds one new cancellation mail for that member

#### Scenario: Failed mail stays without content
- **WHEN** an organizer resends a failed cancellation
- **THEN** the row of the failed mail in the outbox still holds no recipient, subject, body or calendar file

### Requirement: Waiting mail before a resent cancellation
When an organizer resends a cancellation, Adunata SHALL delete every mail to that member about the same invitation that still waits in the outbox, in the transaction that queues the new mail.

#### Scenario: Second resend while the first one waits
- **WHEN** an organizer resends a failed cancellation twice before Adunata delivers the first resent mail
- **THEN** the outbox holds exactly one waiting mail about that invitation, the cancellation of the second resend, and still holds the entry of the failed mail

### Requirement: Link after a resent cancellation
Resending a cancellation SHALL create no personal link and SHALL revoke none. The mail SHALL contain no personal link.

#### Scenario: Active link stays
- **WHEN** an organizer resends the cancellation to a member whose personal link works
- **THEN** the same link still opens the page of the cancelled gathering and the new mail contains no personal link

#### Scenario: Revoked link stays revoked
- **WHEN** an organizer resends the cancellation to a member whose link is revoked
- **THEN** the link stays revoked and the outbox holds one new cancellation mail for the member

### Requirement: Limits of resending a cancellation
Adunata SHALL refuse to resend a cancellation with status 422 and an error at the field `gathering` while the gathering is not cancelled or once it has ended. The code SHALL be `ended` for every gathering that has ended and `notCancelled` for any other gathering that is not cancelled. An invitation that does not exist, is not notified or belongs to a member taken out at the gathering SHALL answer 404. A refusal SHALL queue no mail.

#### Scenario: Gathering that is not cancelled
- **WHEN** an organizer sends the request for a notified invitation to a gathering that is neither cancelled nor ended
- **THEN** the answer has status 422 with the code `notCancelled` at the field `gathering` and the outbox holds no new mail

#### Scenario: Gathering that has ended
- **WHEN** an organizer sends the request for a notified invitation to a gathering whose last day lies in the past, whether it is cancelled or not
- **THEN** the answer has status 422 with the code `ended` at the field `gathering` and the outbox holds no new mail

#### Scenario: Last day of a cancelled gathering
- **WHEN** an organizer sends the request on the last day of a cancelled gathering
- **THEN** the answer has status 204 and the outbox holds one new cancellation mail

#### Scenario: Unknown or taken out
- **WHEN** an organizer sends the request for an id that no invitation has and for the invitation of a member who is taken out at the cancelled gathering
- **THEN** both answers have status 404 and the outbox holds no new mail

#### Scenario: Not notified
- **WHEN** an organizer sends the request for an invitation to a cancelled gathering that is not notified
- **THEN** the answer has status 404, the outbox holds no new mail and the invitation stays not notified

#### Scenario: No longer notified while the request waits
- **WHEN** an invitation stops being notified while the request to resend its cancellation waits for the gathering
- **THEN** the answer has status 404 and the outbox holds no new mail

#### Scenario: Without a session
- **WHEN** a request without an organizer session goes to `POST /api/invitations/{id}/cancellation-mail`
- **THEN** the answer has status 401 and the outbox holds no new mail

#### Scenario: Resend of the invitation stays refused
- **WHEN** an organizer sends `POST /api/invitations/{id}/resend` for an invitation to a cancelled gathering
- **THEN** the answer has status 422 with the code `cancelled` at the field `gathering`, the link stays as it is and the outbox holds no new mail

## MODIFIED Requirements

### Requirement: Limits of inviting members
Adunata SHALL invite each member at most once per gathering. Adunata SHALL refuse invitations and resends of an invitation for a gathering that is cancelled or has ended. Deactivating a member SHALL leave the member's existing invitations and links working.

#### Scenario: Closed gathering
- **WHEN** an organizer opens the address of the choice of a cancelled or ended gathering
- **THEN** the overview of the gathering opens

#### Scenario: Ended gathering
- **WHEN** an organizer tries to invite members to a gathering whose last day has passed
- **THEN** Adunata refuses and creates no invitation

#### Scenario: Member added later
- **WHEN** an organizer adds a member after the first round of invitations and applies "All active members" in the choice
- **THEN** only the new member gets a tick and only the new member is invited
