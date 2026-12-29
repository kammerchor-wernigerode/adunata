# Spec Delta

## ADDED Requirements

### Requirement: Return to the overview
When an organizer returns to the overview from a page of the same gathering, it SHALL show the search, the filters, "Sort by", "Group by" and the open or closed state of "More filters" as the organizer left them. These pages are the page of one invitation, "Invite members", the line-up of the gathering, the line-up of a project opened from the overview and the form that changes the gathering. This SHALL hold for every link and button back, for the end of an action and for Back in the browser.

#### Scenario: Breadcrumbs of an invitation
- **WHEN** an organizer searches the overview for "Becker", turns on "Accepted", in German "Zusagen", "Alto", "Needs beds", in German "Braucht Betten", and "With car", in German "Mit Auto", chooses "Arrival", in German "Anreise", in "Sort by" and "Status" in "Group by", opens a member from the list and chooses the gathering in the breadcrumbs
- **THEN** the search field reads "Becker", the same four chips are on, "Sort by" shows "Arrival", "Group by" shows "Status" and the list shows only the members who match

#### Scenario: Back in the browser
- **WHEN** an organizer with the same search, filters, sorting and grouping opens a member from the list and goes back in the browser
- **THEN** the overview shows the same search, filters, sorting and grouping

#### Scenario: Cancel in the form of the gathering
- **WHEN** an organizer with the same search, filters, sorting and grouping chooses "Edit gathering", in German "Treffen bearbeiten", and presses "Cancel", in German "Abbrechen"
- **THEN** the overview shows the same search, filters, sorting and grouping

#### Scenario: Save in the form of the gathering
- **WHEN** an organizer with the same search, filters, sorting and grouping changes the title in the form of the gathering and saves
- **THEN** the overview shows the new title and the same search, filters, sorting and grouping

#### Scenario: Member taken off the gathering
- **WHEN** an organizer turns on "Pending", in German "Offen", in the overview of a gathering in a project, opens a pending member and takes the member off the gathering
- **THEN** the overview shows the notice about that member, "Pending" is on and the list shows the remaining pending members

#### Scenario: Members invited
- **WHEN** an organizer turns on "Pending", in German "Offen", in the overview of a gathering without a project, opens the page "Invite members", in German "Mitglieder einladen", and invites a member
- **THEN** the overview shows the notice about the invitation, "Pending" is on and the list shows the new member too

#### Scenario: Line-up of the gathering
- **WHEN** an organizer turns on "Pending", in German "Offen", in the overview of a gathering in a project, opens the line-up of the gathering and leaves it once with "Cancel", in German "Abbrechen", and once with "Save", in German "Speichern"
- **THEN** "Pending" is on each time

#### Scenario: Line-up of a project
- **WHEN** an organizer turns on "Pending", in German "Offen", in the overview of a gathering in a project, opens the line-up of the project from there and leaves it once with "Cancel", in German "Abbrechen", and once with "Save", in German "Speichern"
- **THEN** the overview of the same gathering opens and "Pending" is on each time

#### Scenario: More filters in a narrow container
- **WHEN** an organizer opens "More filters", in German "Weitere Filter", in a container narrower than 44rem, opens a member from the list and returns with the breadcrumbs
- **THEN** the disclosure "More filters" is open

### Requirement: End of the kept overview
Adunata SHALL keep the state of the overview for one gathering only, until the organizer opens a page other than the overview and the pages that "Return to the overview" names, reloads the page or the session ends. After that the overview SHALL open with an empty search, "All", in German "Alle", no other chip, "More filters" closed, sorting by name and the default grouping.

#### Scenario: Opened from the gathering list
- **WHEN** an organizer searches the overview for "Becker", turns on "Accepted", in German "Zusagen", opens the gathering list and opens the same gathering from there
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows every invitation

#### Scenario: Opened from the page of a project
- **WHEN** an organizer with the same search and filter opens the page of a project of the gathering and opens the same gathering from there
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows every invitation

#### Scenario: Another gathering
- **WHEN** an organizer with the same search and filter goes in the browser straight to the overview of another gathering, and then straight back to the first one
- **THEN** both overviews show an empty search field and "All", in German "Alle", and the other overview never shows the search or the filter of the first one, not even while it opens

#### Scenario: Reload
- **WHEN** an organizer with the same search and filter reloads the page
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows every invitation

#### Scenario: Next organizer in the same tab
- **WHEN** an organizer with the same search and filter opens a member from the list, the session ends by sign-out or by an answer with status 401, and an organizer opens the same gathering in the same tab after a new sign-in without a reload
- **THEN** the search field is empty, "All", in German "Alle", is chosen and the list shows every invitation

### Requirement: Privacy of the search in the overview
The search term of the overview SHALL appear neither in the address nor in the state of an entry of the history nor in the storage of the browser, because it often is the name of a member.

#### Scenario: Search kept over an invitation
- **WHEN** an organizer searches the overview for "becker", opens a member from the list and returns with the breadcrumbs
- **THEN** the search field reads "becker", and neither an address nor a state in the history, nor the local storage, nor the session storage contains "becker"

### Requirement: Section chip that disappears from the overview
A chip of the group "Sections", in German "Register", that is on and that the overview no longer offers SHALL drop out of the filters. It SHALL be off when the overview offers it again.

#### Scenario: Section deleted
- **WHEN** an organizer turns on "Alto" and "Bass", opens a member from the list, another organizer deletes the section "Alto" and the first organizer returns to the overview
- **THEN** only the chip "Bass" is on and the list shows the members of "Bass"

#### Scenario: Last section deleted
- **WHEN** the chip "No section", in German "Ohne Register", is on, the overview is fetched again after the last section was deleted, and once more after someone added a section
- **THEN** the overview without a section shows every invitation and names no filter, and after that the chip "No section" is shown and off

#### Scenario: Chip appears again
- **WHEN** the chip "No section", in German "Ohne Register", is on, the overview is fetched again after the only invited member without a section got one, and once more after another member without a section was invited
- **THEN** the chip "No section" is shown and off, and the list shows every invitation

## MODIFIED Requirements

### Requirement: View of the overview
The overview SHALL sort its rows by name or by arrival, with a select "Sort by", in German "Sortieren nach", whose options are "Name" and "Arrival", in German "Anreise". Sorting by arrival SHALL put members without an arrival last and break ties by name. When an organizer opens the gathering anew, sorting by name SHALL be chosen. A return as "Return to the overview" describes SHALL keep the choice. Inside a group the rows SHALL follow "Sort by".

#### Scenario: Sorted by arrival
- **WHEN** an organizer chooses "Arrival" in "Sort by" while one member has no arrival
- **THEN** the rows follow the arrival, members with the same arrival follow by name and the member without an arrival comes last

#### Scenario: Sorting of a gathering opened anew
- **WHEN** an organizer chooses "Arrival", in German "Anreise", in "Sort by", opens the gathering list and opens the gathering from there
- **THEN** "Sort by" shows "Name" and the rows follow the name

### Requirement: Grouping of the overview
The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. Until the organizer chooses, "Section" SHALL be chosen while a section exists and "Status" otherwise. A choice SHALL hold while the page is open, also after a fetch, and after a return as "Return to the overview" describes. Beyond that Adunata SHALL not remember it. Picking the option already shown SHALL count too, except in a native select, which does not report it.

#### Scenario: Opened with sections
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto" while the ensemble has the section "Alto"
- **THEN** "Group by" shows "Section", in German "Register", a heading of level 2 reads "Alto (3)" above their rows and no heading names a status

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members while the ensemble has no section
- **THEN** "Group by" shows "Status" and a heading of level 2 reads "Accepted (5)", in German "Zugesagt (5)", above their rows

#### Scenario: Without groups
- **WHEN** the organizer chooses "Nothing", in German "Nichts", in "Group by"
- **THEN** the list shows every row in one list without headings

#### Scenario: Choice outlasts a fetch
- **WHEN** a section exists, the organizer chooses "Status" and the overview is fetched again, for example after a reminder
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Status chosen while already shown
- **WHEN** the ensemble has no section, an organizer with a mouse or a keyboard opens the list of "Group by" and picks "Status", which it already shows, and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status", offers "Section", in German "Register", and the rows are grouped by status

#### Scenario: First section appears without a choice
- **WHEN** the ensemble has no section, the organizer leaves "Group by" alone or closes its list with Escape, and the overview is fetched again after someone added the first section
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: Status chosen in a native select
- **WHEN** the ensemble has no section, an organizer on a device with a coarse primary pointer chooses "Nothing", in German "Nichts", and then "Status" in "Group by", and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Choice ends with the visit
- **WHEN** a section exists, the organizer chooses "Status" and then reloads the page, or opens the gathering list and opens the gathering from there
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status
