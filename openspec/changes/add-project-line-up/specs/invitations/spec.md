## ADDED Requirements

### Requirement: Not notified invitations
An invitation SHALL record whether a mail about its gathering went out to its member. An invitation that the line-up creates SHALL be "not notified yet", in German "noch nicht benachrichtigt", without a mail and without a personal link. It SHALL be pending and SHALL not count as revoked.

#### Scenario: Line-up creates an invitation without a link
- **WHEN** a member joins the line-up of a project with an upcoming gathering
- **THEN** the invitation of the member at that gathering is pending and not notified, has no personal link and no mail is queued for it

#### Scenario: No secret opens a not notified invitation
- **WHEN** someone opens a personal link with any secret while the only invitation of a gathering is not notified
- **THEN** Adunata shows the page of an invalid link and reveals no gathering or member

#### Scenario: Revoking leaves it not notified
- **WHEN** an organizer sends a revocation for an invitation that is not notified
- **THEN** the invitation stays not notified and no mail is queued

#### Scenario: Response by an organizer
- **WHEN** an organizer saves a response for a member whose invitation is not notified
- **THEN** Adunata stores the response and the invitation stays not notified

### Requirement: Notified invitations
An invitation that the action to invite or a resend creates SHALL be notified from the start. An invitation SHALL count as notified once its mail is queued, also when that mail fails later. A resend SHALL make an invitation that is not notified notified. Every invitation that existed before this version SHALL count as notified.

#### Scenario: Invitation through the action to invite
- **WHEN** an organizer invites an active member to an open gathering in no project
- **THEN** the invitation is notified

#### Scenario: Failed mail stays notified
- **WHEN** the invitation mail of a notified invitation fails for good
- **THEN** the invitation stays notified and its row reads "mail failed", not "not notified yet"

#### Scenario: Resend notifies
- **WHEN** an organizer resends an invitation that is not notified
- **THEN** Adunata queues the invitation mail with a new personal link and the invitation is notified

#### Scenario: Invitations before the update
- **WHEN** an instance is updated to this version with invitations of earlier versions
- **THEN** every one of them is notified

### Requirement: Notify members
"Notify members", in German "Mitglieder benachrichtigen", SHALL send the invitation mail, with its calendar file and a new personal link, to every active member at the gathering who is not notified yet, SHALL make each of these invitations notified and SHALL report their count. Inactive members SHALL stay not notified. Adunata SHALL refuse it for a gathering that is cancelled or has ended, with the same errors as a resend, and SHALL accept it after the first day and after the deadline.

#### Scenario: Notify the line-up
- **WHEN** a gathering has three invitations that are not notified, two of active members and one of an inactive member, and one notified invitation, and an organizer notifies the members
- **THEN** Adunata queues the invitation mail with the calendar file `gathering.ics` for the two active members only, both invitations are notified, the inactive member stays not notified and Adunata reports a count of 2

#### Scenario: Nobody to notify
- **WHEN** every active member at a gathering is notified and an organizer notifies the members
- **THEN** Adunata queues no mail and reports a count of 0

#### Scenario: Cancelled gathering
- **WHEN** an organizer notifies the members of a cancelled gathering
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"cancelled"}]}` and queues no mail

#### Scenario: Ended gathering
- **WHEN** an organizer notifies the members of a gathering whose last day has passed
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"ended"}]}` and queues no mail

#### Scenario: Gathering has begun
- **WHEN** a gathering has begun and has not ended and an organizer notifies its members
- **THEN** Adunata queues the mails

#### Scenario: No organizer session
- **WHEN** a request to notify the members of a gathering comes without a valid organizer session
- **THEN** Adunata answers with status 401 and queues no mail

### Requirement: No plain invitation to a gathering in a project
A member SHALL reach a gathering of a project only through the line-up. Adunata SHALL refuse `POST /api/gatherings/{id}/invitations` for a gathering that lies in a project, with status 422 and the code `inProject` on the field `gathering`, and SHALL create no invitation and queue no mail.

#### Scenario: Invitation to a gathering in a project
- **WHEN** an organizer sends `POST /api/gatherings/{id}/invitations` with one active member for a gathering that lies in a project
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"inProject"}]}`, creates no invitation and queues no mail

#### Scenario: Gathering without a project
- **WHEN** an organizer invites one active member to an open gathering that lies in no project
- **THEN** Adunata creates the invitation and queues its mail as before

## MODIFIED Requirements

### Requirement: Personal link
Each notified invitation SHALL have its own link that identifies it through a random secret of at least 128 bits. An invitation that is not notified SHALL have no link. Adunata SHALL store only a hash of the secret. The link SHALL grant access to that one invitation and nothing else. When the operator set a contact mail address, the page of an invalid link SHALL show it after its text in one sentence, as a link that opens a new mail to that address.

#### Scenario: Open a valid link
- **WHEN** a member opens the personal link of an invitation
- **THEN** Adunata shows the response form for that invitation without asking for a sign-in

#### Scenario: Guessed link
- **WHEN** someone opens a link with a secret that matches no invitation
- **THEN** Adunata shows a page that says the link is invalid and reveals no gathering or member

#### Scenario: Text of an invalid link
- **WHEN** a member opens a personal link that a newer one replaced and the operator set no contact mail address
- **THEN** the page reads "This link is not valid", in German "Dieser Link ist nicht gültig", says that the member did nothing wrong, points to the newest mail about the gathering and to the people who plan it, and offers no action

#### Scenario: Contact on the page of an invalid link
- **WHEN** the operator set the contact mail address `orga@example.org` and a member opens a link that the server does not know, or a link without a secret
- **THEN** after its text the page reads "You can also write to orga@example.org.", in German "Du kannst auch an orga@example.org schreiben."
- **AND** the address is a link to `mailto:orga@example.org`

#### Scenario: Contact only on the page of an invalid link
- **WHEN** the operator set a contact mail address and a member opens a valid personal link
- **THEN** the page does not show the contact address

### Requirement: Remind pending members
An organizer SHALL be able to remind every member of a gathering who has not answered. The recipients SHALL be every notified invitation of the gathering that has no response and whose link is active, including invitations whose mail failed for good. For a gathering without a project the recipients SHALL include invitations of deactivated members. For a gathering in a project they SHALL include only active members. A member who is not notified yet SHALL not be reminded. A tentative answer SHALL count as an answer.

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

#### Scenario: Not notified member is skipped
- **WHEN** a gathering has one pending notified invitation and one pending invitation that is not notified and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the notified member only and reports a count of 1

#### Scenario: Inactive member in a project is skipped
- **WHEN** a gathering in a project has pending notified invitations of one active and one inactive member and an organizer reminds the pending members
- **THEN** Adunata queues a reminder for the active member only

#### Scenario: Inactive member without a project
- **WHEN** a gathering without a project has a pending notified invitation of an inactive member and an organizer reminds the pending members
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
