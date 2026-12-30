# Spec Delta

## ADDED Requirements

### Requirement: Closed gathering without invitations
The responses of a cancelled or ended gathering without invitations SHALL consist of the one muted sentence "Nobody was invited.", in German "Niemand war eingeladen.", without summary, staffing, search, filters, sorting, count, button that resets and link to download. Once that is known, the section "Invitations" or "At this gathering" SHALL be left out, unless it shows a message after an action or the question before a cancellation is still open.

#### Scenario: Cancelled without invitations
- **WHEN** an organizer opens the overview of a cancelled gathering without invitations while the ensemble has sections
- **THEN** the page shows "Nobody was invited." once, neither "Nobody matches the filters." nor "Reset search and filters", no search field, no "Sort by", no "Download CSV" and no heading "Invitations", and "Delete gathering" stays

#### Scenario: Ended without invitations in a project
- **WHEN** an organizer opens the overview of an ended gathering in a project without invitations
- **THEN** the page shows "Nobody was invited." and no heading "At this gathering"

#### Scenario: Cancelled a moment ago
- **WHEN** an organizer confirms the question before the cancellation of a gathering without invitations
- **THEN** the page shows "Nobody was invited.", the section "Nobody invited yet", in German "Noch niemand eingeladen", is gone and the focus is on "Cancelled", in German "Abgesagt", in the head of the overview

#### Scenario: Message after an action
- **WHEN** an organizer arrives from an action whose message stands in the section "Invitations" and the gathering was cancelled without invitations meanwhile
- **THEN** the section shows the message

#### Scenario: Closed gathering with invitations
- **WHEN** an organizer opens the overview of a cancelled gathering with one invitation
- **THEN** the page shows summary, search, filters, the row, "Download CSV" and the section "Invitations"

## MODIFIED Requirements

### Requirement: Download link on the overview
The overview SHALL offer a link that downloads the file in the language of the interface, also for a cancelled or ended gathering, as long as the gathering has an invitation. Next to it the page SHALL show, without hover or click, the notice "The file holds personal data. Adunata does not delete it, so delete it once you no longer need it.", in German "Die Datei enthält personenbezogene Daten. Adunata löscht sie nicht, also lösche sie, sobald du sie nicht mehr brauchst." The link SHALL be a shadcn component.

#### Scenario: Link and notice
- **WHEN** an organizer with an English interface opens the overview of a gathering with an invitation
- **THEN** the page shows the link "Download CSV" and the English notice next to it

#### Scenario: German interface
- **WHEN** an organizer with a German interface opens the overview of a gathering with an invitation
- **THEN** the page shows the link "Download CSV", in German "CSV herunterladen", its address names the language `de`, and the German notice is next to it

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended and has an invitation
- **THEN** the overview still shows the link and the notice

### Requirement: Search on the page "Line-up at this gathering"
The search SHALL filter the rows by name. When search and view leave no row, the page SHALL name the cause and quote the search term, as "Empty list after filter or search" of `user-interface` asks, and offer "Reset search and filters", in German "Suche und Filter zurücksetzen". The button SHALL empty the search, choose the view "All" and move the focus to the search field.

#### Scenario: Search without a match
- **WHEN** an organizer enters "xyz", which no row has, and then chooses "Reset search and filters"
- **THEN** the page first shows "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", with "Reset search and filters", then every row again with the focus on the search field

#### Scenario: View without a member
- **WHEN** nobody is taken out at the gathering and an organizer chooses the view "Taken out", in German "Herausgenommen"
- **THEN** the place of the rows shows "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and "Reset search and filters", which chooses the view "All", shows every row and moves the focus to the search field

#### Scenario: Search and view without a match
- **WHEN** an organizer chooses the view "Taken out" and enters "xyz", which no row of it matches
- **THEN** the page shows "No member matches the search “xyz” and the filter.", in German "Kein Mitglied passt auf die Suche „xyz“ und den Filter."

#### Scenario: Nobody in the line-up
- **WHEN** an organizer opens the page of a gathering whose projects have an empty line-up
- **THEN** the place of the rows shows "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", without a button
