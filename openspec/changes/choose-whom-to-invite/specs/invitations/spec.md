## MODIFIED Requirements

### Requirement: Invite active members
An organizer SHALL invite members to an open gathering by choosing them on a page of the gathering with the steps "Choice" and "Check", and SHALL send only from the step "Check". Opening the page and ticking SHALL send no mail. The step "Choice" SHALL list every active member sorted by last name with name and section and SHALL start with no tick. A member who is invited to the gathering already SHALL carry "invited", in German "eingeladen", and have no check box. Members who are not active SHALL not appear. The combobox "Apply a preselection", in German "Vorauswahl übernehmen", SHALL offer the invitees of each upcoming gathering with at least one invitation by first day, then of each gathering of the last twelve months newest first, cancelled ones included and the own gathering excluded, each named with title, span and count of invitations, and after a separator "All active members ({count})", in German "Alle aktiven Mitglieder ({count})". Applying a preselection SHALL tick each active member of it who is not invited to this gathering and SHALL never remove a tick. The step "Check" SHALL name the count and the names of the chosen members per section in the order of the sections, members without a section last under "No section", in German "Ohne Register". When the chosen members are every active member who is not invited yet, it SHALL say "These are all active members who are not invited yet.", in German "Das sind alle aktiven Mitglieder, die noch nicht eingeladen sind." Each step SHALL have its own entry in the browser history, and the Back key and a reload SHALL keep the step and every tick. The client SHALL send the chosen members as `memberIds`. Adunata SHALL invite each member at most once per gathering. Adunata SHALL refuse invitations and resends for a gathering that is cancelled or has ended. Deactivating a member SHALL leave the member's existing invitations and links working.

#### Scenario: Choice starts empty
- **WHEN** an organizer opens the choice of an open gathering with 3 active members, one inactive member and nobody invited
- **THEN** the page shows the heading "Invite members", in German "Mitglieder einladen", 3 rows without a tick, no row of the inactive member and the status "0 of 3 active members selected", in German "0 von 3 aktiven Mitgliedern ausgewählt", and no mail is queued

#### Scenario: Invited member has no check box
- **WHEN** an organizer opens the choice of a gathering to which one of 3 active members is invited
- **THEN** that member's row reads "invited", in German "eingeladen", and has no check box, and the other two rows have one

#### Scenario: Preselection adds ticks
- **WHEN** an organizer ticks member A by hand and applies the preselection of an earlier gathering whose invitees are members B and C, and C is invited to this gathering already
- **THEN** A and B are ticked, C stays without check box and the status line starts with "1 applied.", in German "1 übernommen."

#### Scenario: Preselection of all active members
- **WHEN** an organizer with one member ticked by hand applies "All active members (3)" on a gathering without invitations
- **THEN** all 3 active members are ticked and the status line starts with "3 applied, 1 of them were ticked already.", in German "3 übernommen, 1 davon waren schon angehakt."

#### Scenario: Options of the preselection
- **WHEN** an organizer opens "Choose a preselection", in German "Wähle eine Vorauswahl", on a gathering while one upcoming gathering has invitations, one upcoming gathering has none, one gathering ended two months ago and one ended fourteen months ago
- **THEN** the group "Invitees of a gathering", in German "Eingeladene eines Treffens", lists the upcoming gathering with invitations and then the one that ended two months ago, each with title, span and count, without the own gathering, followed by "All active members ({count})"

#### Scenario: Continue without a tick
- **WHEN** an organizer presses "Continue", in German "Weiter", without a tick
- **THEN** the page stays on the step "Choice" and shows the error alert "Choose at least one member.", in German "Wähle mindestens ein Mitglied."

#### Scenario: Check names the chosen members
- **WHEN** an organizer ticks Miriam Çelik and Hannah Grünewald of the section "Alto" and presses "Continue"
- **THEN** the step "Check" shows "Check the invitation", in German "Einladung prüfen", "2 members receive an invitation to {title}.", "Alto: Miriam Çelik, Hannah Grünewald", "A sent mail cannot be called back.", in German "Eine verschickte Mail lässt sich nicht zurückholen.", and the button "Send 2 invitations", in German "2 Einladungen senden"

#### Scenario: Check covers everyone
- **WHEN** an organizer ticks every active member who is not invited yet and presses "Continue"
- **THEN** the step "Check" shows "These are all active members who are not invited yet."

#### Scenario: Invite everyone
- **WHEN** an organizer applies "All active members" on a gathering without invitations, presses "Continue" and then "Send {count} invitations"
- **THEN** Adunata creates one invitation per active member and queues one mail per invitation

#### Scenario: Invite a subset
- **WHEN** an organizer ticks two active members and presses "Send 2 invitations" in the step "Check"
- **THEN** the client sends `POST /api/gatherings/{id}/invitations` with exactly those two `memberIds`, Adunata creates invitations and queues mail for those two members only, and the overview opens with the success alert "2 members invited.", in German "2 Mitglieder eingeladen.", which has the focus

#### Scenario: Back key keeps the ticks
- **WHEN** an organizer with two ticks opens the step "Check" and presses the Back key of the browser
- **THEN** the step "Choice" shows with both ticks

#### Scenario: Reload keeps the step
- **WHEN** an organizer reloads the page in the step "Check"
- **THEN** the step "Check" shows with the same members

#### Scenario: Check without a tick
- **WHEN** an organizer opens the address of the step "Check" without any tick
- **THEN** the page shows the step "Choice"

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with an error, including 422 for a gathering closed in the meantime
- **THEN** the step "Check" stays with every tick and shows the error alert "The invitations were not sent. Try again.", in German "Die Einladungen sind nicht verschickt. Versuch es noch einmal."

#### Scenario: Closed gathering
- **WHEN** an organizer opens the address of the choice of a cancelled or ended gathering
- **THEN** the overview of the gathering opens

#### Scenario: Ended gathering
- **WHEN** an organizer tries to invite members to a gathering whose last day has passed
- **THEN** Adunata refuses and creates no invitation

#### Scenario: Member added later
- **WHEN** an organizer adds a member after the first round of invitations and applies "All active members" in the choice
- **THEN** only the new member gets a tick and only the new member is invited
