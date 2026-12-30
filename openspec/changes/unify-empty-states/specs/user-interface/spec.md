# Spec Delta

## ADDED Requirements

### Requirement: One form per kind of empty state
A page without any entry of its main content SHALL show a card with a title and one sentence, aligned left and without an icon, and one button with the variant `primary`, which then stands only in the card. A part of a page without an entry SHALL show one sentence, below its heading where it has one. When nothing is left to do, one sentence SHALL say so without a button. The sentence of every kind SHALL have the muted text colour.

#### Scenario: Main content of a page
- **WHEN** an organizer opens the list of sections while no section exists
- **THEN** a card shows the title "No sections yet", in German "Noch keine Register", as `h2`, one muted sentence and the link "Add section", in German "Register hinzufügen", with the variant `primary`, all aligned left and without an icon, and the head of the page holds no "Add section"

#### Scenario: Part of a page
- **WHEN** an organizer opens the page of a project whose line-up is empty
- **THEN** below the heading of the section "Line-up" one muted sentence reads "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit."

#### Scenario: Nothing left to do
- **WHEN** every active member is invited to an open gathering in no project
- **THEN** the section "Invitations" shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", muted and without a link to invite

### Requirement: Place and time of an empty state
An empty state SHALL replace the element it stands for, so no heading, control or frame of the empty list stays, unless the text of its page keeps it. It SHALL appear only after the server has answered, never while the data load or after they failed.

#### Scenario: Answer is missing
- **WHEN** the gathering list has not loaded yet or its load failed
- **THEN** the page shows no "No gatherings yet" and no "No upcoming gatherings.", and "Create gathering" stands in the head of the page

### Requirement: Optional value that is not set
A page that shows a record SHALL leave out an optional value that is not set. The settings SHALL show "Not set", in German "Nicht gesetzt", in its place.

#### Scenario: Gathering without a description
- **WHEN** an organizer opens a gathering without a description
- **THEN** the page shows neither a text nor a heading in place of the description

#### Scenario: Setting without a value
- **WHEN** an organizer opens the settings while an optional setting without a default has no value
- **THEN** its row reads "Not set"

### Requirement: Label of the button that resets
The button that resets SHALL read "Reset search and filters", in German "Suche und Filter zurücksetzen", where the list has a search and filters or views, whichever of them emptied it. Where a list has only a search, it SHALL read "Reset search", in German "Suche zurücksetzen".

#### Scenario: Search with views
- **WHEN** an organizer searches the page "Edit line-up", which has the views "All" and "Line-up", for "xyz" and no member matches
- **THEN** the button reads "Reset search and filters"

### Requirement: Focus after a reset
The button that resets leaves the page, so the focus SHALL move. It SHALL move to the search field where a form or a step lets a person tick members. On the overview of a gathering and on the list of members it SHALL move to the line with the number of rows. It SHALL never stay on the body of the page.

#### Scenario: Overview of a gathering
- **WHEN** an organizer presses "Reset search and filters" on the overview of a gathering with 14 invitations
- **THEN** the line "14 invitations", in German "14 Einladungen", has the focus

#### Scenario: List of members
- **WHEN** an organizer presses "Reset search and filters" on the list of 97 members
- **THEN** the line "1 to 25 of 97 members", in German "1 bis 25 von 97 Mitgliedern", has the focus

#### Scenario: Reset after a return
- **WHEN** an organizer searches the overview for "xyz", opens "Edit gathering", in German "Treffen bearbeiten", returns with "Cancel", in German "Abbrechen", presses "Reset search and filters", opens "Edit gathering" and returns once more
- **THEN** the search is empty, every filter is off and the list shows every row

## MODIFIED Requirements

### Requirement: Empty list after filter or search
A list that a filter or a search leaves empty SHALL name the cause, the search term and that filters apply, and offer one button that resets both. It SHALL quote the search term. The controls of the list SHALL stay, and the message and the button SHALL stand in place of the rows. The suggestions inside a field, such as the list of time zones, are no such list and keep their own text without a button. The message SHALL keep the inset of the rest of the page. The view "Selected" of the step "Choice" of an invitation is an exception while nobody is selected. It SHALL show the text of the capability `invitations` without a button, because the list waits for a first tick and "All" stands right above it.

#### Scenario: Search finds nobody
- **WHEN** an organizer searches the overview for "xyz" and nobody matches
- **THEN** the list reads "Nobody matches the search “xyz”.", in German "Niemand passt auf die Suche „xyz“.", and offers "Reset search and filters", in German "Suche und Filter zurücksetzen"

#### Scenario: Reset
- **WHEN** the organizer chooses "Reset search and filters", in German "Suche und Filter zurücksetzen"
- **THEN** the search is empty, every filter is off and the list shows every row

#### Scenario: Nobody selected for an invitation
- **WHEN** an organizer without a tick switches the step "Choice" of an invitation to the view "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet.", in German "Noch niemand ausgewählt.", without a button
