# Spec Delta

## ADDED Requirements

### Requirement: Notices of the step "Choice"
The sentence about an applied preselection, the alert about a preselection that failed to load and the alert "Choose at least one member." SHALL show only above the ticks they belong to. When the history moves to another entry that shows the step "Choice", they SHALL be gone. A preselection still loading at that moment SHALL change no tick and show no notice.

#### Scenario: Applied preselection and the Back key
- **WHEN** an organizer sends an invitation to a gathering, goes back in the history to the entry of the step "Check", which shows the step "Choice", applies a preselection there and goes back once more
- **THEN** the status line shows only the count of the ticks of the entry now shown and no sentence about an applied preselection

#### Scenario: Alert about a missing tick and the Back key
- **WHEN** an organizer sends an invitation to a gathering, goes back in the history to the entry of the step "Check", which shows the step "Choice", presses "Continue" without a tick and goes back once more
- **THEN** the alert "Choose at least one member." does not show

#### Scenario: Failed preselection and the Back key
- **WHEN** a preselection fails to load in the step "Choice" at the entry of the step "Check" and the organizer goes back in the history to the entry of the step "Choice"
- **THEN** the page shows no error alert

#### Scenario: Preselection still loading when the history moves
- **WHEN** an organizer chooses a preselection in the step "Choice", goes back in the history to another entry that shows the step "Choice" and the preselection finishes loading afterwards
- **THEN** the ticks of the entry now shown stay as they were and no notice shows

#### Scenario: Preselection still loading when the history moves back and forth
- **WHEN** an organizer chooses a preselection in the step "Choice", goes back in the history to another entry that shows the step "Choice", goes forward again and the preselection finishes loading afterwards
- **THEN** no tick changes and no notice shows

#### Scenario: Preselection applied at the address of the step "Check"
- **WHEN** an organizer opens the address of the step "Check" without any tick and applies "All active members (3)" as the first change
- **THEN** the address turns into that of the step "Choice", the status line starts with "3 applied." and the focus stays where it was after the option was chosen

### Requirement: Steps while the history moves to another page
The steps "Choice" and "Check" of an invitation SHALL show only the ticks, the search, the view and the notices of that invitation. While the history moves from an invitation to another page that is still loading, the page still shown SHALL offer neither step. This holds between invitations to gatherings and to projects in both directions and from each step.

#### Scenario: Jump to the step "Check" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Check" of the invitation to another one, whose page is still loading
- **THEN** no button "Send invitation" shows until the other page has loaded, and "Send invitation" then invites the members ticked there to the other gathering or project

#### Scenario: Jump to the step "Choice" of another invitation
- **WHEN** an organizer jumps in the history from the step "Choice" or "Check" of the invitation to one gathering or project to the step "Choice" of the invitation to another one, whose page is still loading
- **THEN** no check box and no button "Continue" shows until the other page has loaded, and the step "Choice" then shows the ticks of the other invitation

#### Scenario: Failed send and a jump to another invitation
- **WHEN** sending the invitation to a gathering fails and the organizer jumps in the history to the step "Check" of the invitation to another gathering
- **THEN** the alert about the failed send does not show there

#### Scenario: Jump to a sent invitation of another project
- **WHEN** an organizer jumps in the history from the invitation to one project to an entry of a sent invitation to another project
- **THEN** the step "Choice" of the other project shows without ticks and the address names the other project

## MODIFIED Requirements

### Requirement: Browser history of the invitation steps
Each step SHALL have its own entry in the browser history, and the Back key and a reload SHALL keep the step, every tick, the search and the view, also when the browser refuses to write to the session storage. A reload SHALL never bring back the choice that an entry started with once the organizer has changed it. The only exception are changes that the page may not write to the history under the requirement "Changes of the choice and the browser history".

#### Scenario: Back key keeps the ticks
- **WHEN** an organizer with two ticks opens the step "Check" and presses the Back key of the browser
- **THEN** the step "Choice" shows with both ticks

#### Scenario: Reload keeps the step
- **WHEN** an organizer reloads the page in the step "Check"
- **THEN** the step "Check" shows with the same members

#### Scenario: Reload keeps the choice
- **WHEN** an organizer ticks two members, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: Reload keeps a removed tick without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer opens the choice for a project through "Invite again" with Mia and Ben ticked, removes the tick of Ben and reloads the page
- **THEN** the step "Choice" shows with Mia ticked and Ben not ticked

#### Scenario: Reload keeps every change without session storage
- **WHEN** the browser refuses to write to the session storage and an organizer ticks two members for a gathering, enters a search, switches the view to "Selected" and reloads the page in the step "Choice"
- **THEN** the step "Choice" shows with both ticks, the search and the view "Selected"

#### Scenario: New invitation starts empty
- **WHEN** an organizer ticks a member, leaves the step "Choice" through "Cancel" and presses the button that opens the choice again
- **THEN** the step "Choice" shows without a tick, and going back in the history to the first step "Choice" shows it with the tick

#### Scenario: Back to a choice in the view "Selected"
- **WHEN** an organizer ticks a member, switches the view to "Selected", leaves through "Cancel", opens the choice again and goes back in the history to the first step "Choice"
- **THEN** the view "Selected" lists the ticked member and the text "Nobody is selected yet." does not show

#### Scenario: Check without a tick
- **WHEN** an organizer opens the address of the step "Check" without any tick
- **THEN** the page shows the step "Choice"

### Requirement: Changes of the choice and the browser history
In the step "Choice" a tick, an edit of the search, a switch of the view and an applied preselection SHALL take effect without a write to the browser history while the browser accepts writes to the session storage. While it refuses them, each change SHALL update the state of the current entry and SHALL add no entry. The page SHALL write at most 50 such changes within 30 seconds, so that the limit of the browser on writes to the history leaves room for the steps. A change beyond that SHALL still take effect on the page, and the next change it may write SHALL store the whole choice. "Continue" SHALL store the choice in the entry of the step "Choice" outside of this count when it leads to the step "Check". "Continue" without a tick stays in the step "Choice" and SHALL store nothing. While it accepts them, only the first change at an address that names the step "Check" without a tick SHALL write once, to turn the address into that of the step "Choice".

#### Scenario: Many ticks in a row
- **WHEN** an organizer ticks 150 members in a row in the step "Choice"
- **THEN** all 150 members are ticked, the status line counts 150 selected members and the client has neither added nor replaced an entry of the history since the first tick

#### Scenario: Search, view and preselection
- **WHEN** an organizer edits the search, switches the view to "Selected" and back and applies a preselection in the step "Choice"
- **THEN** each change shows and the client has neither added nor replaced an entry of the history

#### Scenario: Ticks while the session storage refuses writes
- **WHEN** the browser refuses to write to the session storage and an organizer ticks two members one after the other in the step "Choice"
- **THEN** both members are ticked, the address and the number of entries of the history stay the same and the Back key leads to the page before the step "Choice"

#### Scenario: Many changes while the session storage refuses writes
- **WHEN** the browser refuses to write to the session storage and an organizer makes 61 changes within 30 seconds in the step "Choice" and one more change after that time
- **THEN** every change shows, the page writes 50 of the first 61 changes to the history and the state of the entry holds the whole choice after the last change

#### Scenario: Tick removed beyond the limit before "Continue"
- **WHEN** the browser refuses to write to the session storage, an organizer makes 50 changes within 30 seconds, removes a tick right after them, presses "Continue", reloads the page and goes back in the history
- **THEN** the step "Choice" shows without the removed tick and with every other tick

#### Scenario: First tick at the address of the step "Check"
- **WHEN** an organizer opens the address of the step "Check" without any tick and ticks two members one after the other
- **THEN** the page stays on the step "Choice" with both ticks, the address no longer names the step "Check" and the client replaced one entry of the history

### Requirement: Empty list of the step "Choice"
When the step "Choice" has no active member to list, it SHALL show "No active members yet.", in German "Noch keine aktiven Mitglieder.", in place of the rows, whatever the search and the view are. Otherwise, when the view "Selected" holds nobody, it SHALL show "Nobody is selected yet.", in German "Noch niemand ausgewählt.", in place of the rows, whatever the search is. Both SHALL be plain text without a button. The view "Selected" SHALL list only members who have a check box.

#### Scenario: No active member
- **WHEN** an organizer opens the step "Choice" while no member is active
- **THEN** the place of the rows shows "No active members yet." without a button

#### Scenario: Nobody selected
- **WHEN** an organizer without a tick switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." without a button

#### Scenario: Nobody selected with a search
- **WHEN** an organizer without a tick enters "xyz" in the search and switches the view to "Selected"
- **THEN** the place of the rows shows "Nobody is selected yet." and neither the text about the search nor "Reset search"

#### Scenario: Search without a hit
- **WHEN** an organizer enters "xyz" in the search of the view "All" and no active member matches
- **THEN** the place of the rows shows "No member matches the search “xyz”." with the button "Reset search"

#### Scenario: Last tick removed in the view "Selected"
- **WHEN** an organizer with one ticked member removes that tick in the view "Selected"
- **THEN** the row of the member stays without a tick and the text "Nobody is selected yet." does not show

#### Scenario: Selected member was invited meanwhile
- **WHEN** an organizer ticks one member for a gathering, switches the view to "Selected", sends the invitation and goes back in the history to the step "Choice"
- **THEN** the view "Selected" shows no row, the place of the rows shows "Nobody is selected yet." without a button and the status line counts 0 selected members

#### Scenario: One of two selected members was invited meanwhile
- **WHEN** the history shows a step "Choice" in the view "Selected" with the ticks of two members, of whom one has been invited to the gathering since
- **THEN** the view "Selected" lists only the other member, with a tick, and the status line counts one selected member
