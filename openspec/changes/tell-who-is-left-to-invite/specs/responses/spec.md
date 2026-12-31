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

### Requirement: Page of a gathering after a send of invitations
After a successful send of invitations the page of the gathering SHALL treat the members of the send as invited, also while the overview still loads again.

#### Scenario: First invitations
- **WHEN** an organizer invites one of three active members to a gathering without invitations and the overview has not loaded again yet
- **THEN** the page shows "One member invited.", in German "Ein Mitglied eingeladen.", and "Invite more members", in German "Weitere Mitglieder einladen", and not "Nobody invited yet", in German "Noch niemand eingeladen"

#### Scenario: Last members invited
- **WHEN** an organizer invites every member who was left and the overview has not loaded again yet
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link to invite
