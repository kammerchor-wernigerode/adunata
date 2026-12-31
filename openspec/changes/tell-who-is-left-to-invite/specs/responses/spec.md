# Spec Delta

## ADDED Requirements

### Requirement: Members left to invite in the overview
The field `leftToInvite` of `GET /api/gatherings/{id}/overview` SHALL count the active members who have no row in that overview. A member who is taken out at the gathering has no row. The count SHALL follow the same rule for every gathering, also for one in a project and for a cancelled or ended one.

#### Scenario: Some members left
- **WHEN** 2 of 3 active members are invited to a gathering in no project, an inactive member is not invited and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Nobody left
- **WHEN** every active member is invited to a gathering, an inactive member is not and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 0`

#### Scenario: Invited member who is inactive
- **WHEN** a gathering has invitations of one active and one inactive member, one more active member is not invited and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Member taken out
- **WHEN** a member is taken out at a gathering, every other active member has a row and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Gathering without invitations
- **WHEN** a gathering has no invitation, the instance has 3 active members and an organizer reads the overview
- **THEN** the answer carries no row and `"leftToInvite": 3`

### Requirement: Recipients in the rows of the overview
Each row of `GET /api/gatherings/{id}/overview` SHALL carry `remindable` and `notifiable`. `remindable` SHALL be true exactly when the member is a recipient of the reminder of the gathering at the moment of the read, and `notifiable` exactly when the member is a recipient of "Notify line-up", in German "Mitwirkende benachrichtigen". While Adunata refuses that mail for the gathering, its field SHALL be false in every row.

#### Scenario: Pending members outside of a project
- **WHEN** an open gathering in no project has pending notified invitations of an active member, of an inactive member and of an active member with a revoked link, and an accepted one, and an organizer reads the overview
- **THEN** the rows of the first two carry `"remindable": true`, the other two carry `"remindable": false` and every row carries `"notifiable": false`

#### Scenario: Pending members in a project
- **WHEN** an open gathering in a project has pending notified invitations of an active and of an inactive member and invitations that are not notified of an active and of an inactive member, and an organizer reads the overview
- **THEN** only the active notified member carries `"remindable": true` and only the active member who is not notified carries `"notifiable": true`

#### Scenario: Answer without a notification
- **WHEN** an organizer saved a response for an active member whose invitation is not notified and reads the overview of the open gathering
- **THEN** the row carries `"notifiable": true` and `"remindable": false`

#### Scenario: Deadline passed or gathering begun
- **WHEN** the deadline of a gathering has passed or the gathering has begun, it has not ended, it has one pending notified member and one active member who is not notified, and an organizer reads the overview
- **THEN** no row carries `"remindable": true` and the member who is not notified carries `"notifiable": true`

#### Scenario: Cancelled or ended gathering
- **WHEN** an organizer reads the overview of a cancelled gathering and of an ended one, each with a pending notified member and an active member who is not notified
- **THEN** every row carries `"remindable": false` and `"notifiable": false`

### Requirement: Requests of the page of a gathering
The page of a gathering SHALL request neither `GET /api/members` nor `GET /api/gatherings/{id}/invitations`. Whether nobody is invited yet, whether an active member is left to invite, and who is reminded or notified SHALL come from `GET /api/gatherings/{id}/overview`.

#### Scenario: Gathering in no project
- **WHEN** an organizer opens an open gathering in no project to which 2 of 3 active members are invited
- **THEN** the section "Invitations", in German "Einladungen", shows "Invite more members", in German "Weitere Mitglieder einladen", and the page has sent neither `GET /api/members` nor `GET /api/gatherings/{id}/invitations`

#### Scenario: Gathering in a project
- **WHEN** an organizer opens an open gathering in a project whose overview has no row
- **THEN** the page shows "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", and has sent neither of the two requests

#### Scenario: Counts from the flags
- **WHEN** the overview of an open gathering carries `"remindable": true` in two rows and `"notifiable": true` in one
- **THEN** the summary shows "Remind 2 members", in German "2 Mitglieder erinnern", and "Notify line-up (1)", in German "Mitwirkende benachrichtigen (1)"

### Requirement: Load of the overview after a send of invitations
After a successful send of invitations the page of the gathering SHALL load the overview again before it appears, within the 1 second that "One step for a fast page" of `user-interface` gives every page. After the send Adunata SHALL request the overview only once.

#### Scenario: Responses after a send
- **WHEN** an organizer invites a member and the overview answers less than 1 second after the send
- **THEN** the page to invite stays until the answer is there, and the page of the gathering appears with the row of the member

#### Scenario: Slow overview after a send
- **WHEN** an organizer invites a member and the overview has no answer after 1 second
- **THEN** the page of the gathering appears, the request for the overview keeps running and no second one goes out, and no request for the invitations goes out

### Requirement: Page of a gathering after a send of invitations
After a successful send of invitations the page of the gathering SHALL treat the members of the send as invited until the overview has loaded again, also when the organizer leaves the page meanwhile and comes back. It SHALL count each of them only once, also when the overview loaded during or after the send.

#### Scenario: Page opened again after a failed reload
- **WHEN** an organizer invites every active member to a gathering without invitations, the overview fails to load again and the organizer opens the gathering list and then the gathering again, where the overview fails once more
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and not "Nobody invited yet", in German "Noch niemand eingeladen"

#### Scenario: First invitations
- **WHEN** an organizer invites one of three active members to a gathering without invitations and the overview has not loaded again yet
- **THEN** the page shows "One member invited.", in German "Ein Mitglied eingeladen.", and "Invite more members", in German "Weitere Mitglieder einladen", and not "Nobody invited yet", in German "Noch niemand eingeladen"

#### Scenario: Last members invited
- **WHEN** an organizer invites every member who was left and the overview has not loaded again yet
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link to invite

#### Scenario: Overview from after the send
- **WHEN** an organizer invites two of three active members to a gathering without invitations, the overview loads after the server has saved the invitations and before the page to invite has the answer, and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members", in German "Weitere Mitglieder einladen", and not "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen."

#### Scenario: Overview read during the send
- **WHEN** an organizer invites every member who was left, the server reads the overview for a link that the pointer rests on before it saves the invitations, and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link to invite

#### Scenario: Member added during the choice
- **WHEN** an organizer has the choice open with two members left, another organizer adds an active member, the overview loads with `"leftToInvite": 3`, the first organizer invites the two and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members", in German "Weitere Mitglieder einladen", and not "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen."

#### Scenario: Member added before the choice
- **WHEN** the overview loaded with `"leftToInvite": 2`, another organizer adds an active member, the choice then offers three members, an organizer invites two of them and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members" and not "Every active member is invited."

#### Scenario: Namesake invited during the choice
- **WHEN** the choice offers two members of the same name, another organizer invites one of them, the overview loads with `"leftToInvite": 1`, the first organizer invites both and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Namesake invited before
- **WHEN** an organizer invites every member who was left, one of them has the same name as a member invited before, and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Second send to a namesake
- **WHEN** two active members with the same name are left, an organizer invites one of them, the overview loads with the row of that member, the organizer invites the other one before the invitations have loaded again, and the reload of the overview after the second send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Send that invites nobody
- **WHEN** an organizer sends invitations to one member for a gathering without invitations, the server answers that it invited nobody because the member is inactive or invited already, and the overview has not loaded again yet
- **THEN** the page of the gathering shows the section "Invitations" while it loads and says neither "Nobody invited yet" nor "Every active member is invited." nor offers to invite

### Requirement: Reminder after a resend that renews a link
After an organizer has sent an invitation again to a pending member whose link was revoked, from the page of the gathering or from the page of the invitation, the page of the gathering SHALL count the member for the reminder if the reminder reaches the member, also when the overview fails to load again.

#### Scenario: Overview fails after the resend
- **WHEN** an open gathering in no project has one pending member with a revoked link, an organizer sends the invitation again and the overview fails to load again
- **THEN** the summary shows "Remind one member", in German "Ein Mitglied erinnern"

#### Scenario: Inactive member in a project
- **WHEN** that member is inactive and the gathering lies in a project
- **THEN** the summary offers no reminder

#### Scenario: Resend from the page of the invitation
- **WHEN** an open gathering in no project has one pending member with a revoked link, an organizer sends the invitation again from the page of the invitation, the overview fails to load again and the organizer opens the page of the gathering
- **THEN** the summary shows "Remind one member"

### Requirement: Counts after a change on another page
After a change on another page that decides who is reminded or left to invite, the page of the gathering SHALL count with that change until the overview has loaded again. This holds for a revoked link, a saved gathering and a member who is active from now on.

#### Scenario: Link revoked
- **WHEN** an open gathering has one pending member with an active link, an organizer revokes the link, the overview fails to load again and the organizer opens the page of the gathering
- **THEN** the summary offers no reminder

#### Scenario: Deadline extended
- **WHEN** the deadline of a gathering in no project has passed, one notified member with an active link is pending, an organizer moves the deadline into the future and the overview fails to load again
- **THEN** the summary shows "Remind one member"

#### Scenario: Member added
- **WHEN** every active member is invited to an open gathering in no project, an organizer who has opened its page adds an active member, returns to the page and the overview fails to load again
- **THEN** the page shows "Invite more members" and not "Every active member is invited."
