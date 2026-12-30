# Spec Delta

## ADDED Requirements

### Requirement: Page behind a link to a project without a gathering
Without a gathering the page behind a link to a project SHALL show below its first section, in place of the cards, the muted sentence "No upcoming gatherings.", in German "Keine kommenden Treffen."

#### Scenario: Project without a gathering
- **WHEN** a member opens the link to a project without a gathering
- **THEN** the page shows its first section and below it "No upcoming gatherings.", and no card

#### Scenario: Only past gatherings
- **WHEN** a member opens the link to a project whose gatherings have all ended
- **THEN** the page shows the folded past gatherings and no "No upcoming gatherings."

## MODIFIED Requirements

### Requirement: Search on the page "Edit line-up"
The search SHALL filter the rows by name. When search and view leave no row, the page SHALL name the cause and quote the search term, as "Empty list after filter or search" of `user-interface` asks, and offer "Reset search and filters", in German "Suche und Filter zurücksetzen". The button SHALL empty the search, choose the view "All" and move the focus to the search field.

#### Scenario: Search finds a member
- **WHEN** an organizer enters "Grün" in the search
- **THEN** only the rows whose name contains "Grün" stand

#### Scenario: Search without a match
- **WHEN** an organizer enters "xyz", which no listed member has, and then chooses "Reset search and filters"
- **THEN** the page first shows "No member matches the search “xyz”.", in German "Kein Mitglied passt auf die Suche „xyz“.", with "Reset search and filters", then every row again with the focus on the search field

#### Scenario: View without a member
- **WHEN** the line-up of the project is empty, no member is ticked and an organizer chooses the view "Line-up", in German "Mitwirkende"
- **THEN** the place of the rows shows "No member matches the filter.", in German "Kein Mitglied passt auf den Filter.", and "Reset search and filters", which chooses the view "All", shows every row and moves the focus to the search field

#### Scenario: Search and view without a match
- **WHEN** an organizer chooses the view "Line-up" and enters "xyz", which no row of it matches
- **THEN** the page shows "No member matches the search “xyz” and the filter.", in German "Kein Mitglied passt auf die Suche „xyz“ und den Filter."
