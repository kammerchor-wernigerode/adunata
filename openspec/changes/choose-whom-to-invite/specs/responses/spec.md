## MODIFIED Requirements

### Requirement: Gathering without invitations
An overview of an open gathering without invitations SHALL show, instead of summary, search, filters and list, a section "Nobody invited yet", in German "Noch niemand eingeladen", that says each member receives a mail with a personal link and offers the link "Invite members", in German "Mitglieder einladen", in the primary look, which opens the choice of members. An open gathering with invitations SHALL offer the link "Invite more members", in German "Weitere Mitglieder einladen", in the look `outline`, as long as an active member is not invited, and otherwise "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link. A cancelled or ended gathering SHALL offer no link. The overview SHALL offer no button that invites members directly.

#### Scenario: No invitations
- **WHEN** an organizer opens the overview of an open gathering without invitations and 97 active members
- **THEN** the page shows "Nobody invited yet", in German "Noch niemand eingeladen", the link "Invite members" in the primary look, no button that invites members and no summary

#### Scenario: Some invitations
- **WHEN** an organizer opens the overview of an open gathering to which 2 of 3 active members are invited
- **THEN** the section "Invitations" shows the link "Invite more members" in the look `outline`

#### Scenario: Everyone invited
- **WHEN** an organizer opens the overview of an open gathering to which every active member is invited
- **THEN** the section "Invitations" shows "Every active member is invited." and no link to the choice

### Requirement: Failures on the overview
A failure to resend, remind, invite or cancel SHALL show as an alert of the kind error.

#### Scenario: Invite fails
- **WHEN** an organizer presses "Send {count} invitations" in the step "Check" and the server fails
- **THEN** an error alert above the buttons names the failure and the ticks stay

#### Scenario: Cancel fails
- **WHEN** an organizer confirms the cancellation and the server fails
- **THEN** the confirmation stays and an error alert names the failure

### Requirement: Invitation buttons of the overview at enlarged text
The link "Invite more members", in German "Weitere Mitglieder einladen", and the link "Download CSV", in German "CSV herunterladen", of the overview SHALL wrap their label within the page when the text is enlarged, keep the size of the text and stay at least 44 px high.

#### Scenario: German at 390 px and 200 %
- **WHEN** an organizer with the client in German opens the overview of a gathering with invitations at 390 px with the text enlarged to 200 % while at least one active member is not invited
- **THEN** the link "Invite more members", in German "Weitere Mitglieder einladen", and the link "Download CSV", in German "CSV herunterladen", show their whole label inside the page, each is at least 44 px high and the page scrolls only vertically
