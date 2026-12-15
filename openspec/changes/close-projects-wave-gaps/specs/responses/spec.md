## MODIFIED Requirements

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, section, status, arrival, departure, beds needed, beds offered, free seats, seats needed and comment, in this order, also while the ensemble has no section. Each cell SHALL hold one plain value. The section cell SHALL hold the name of the section of the member and be empty for a member without one. The status cell of a member who is not notified yet and has no answer SHALL hold "not notified yet", in German "noch nicht benachrichtigt", the words the overview uses for that state, and never the status of a member who has a mail and has not answered. A member who is not notified yet and has an answer that an organizer entered SHALL keep the status of that answer. Grouping on the page SHALL not change the order of the rows in the file.

#### Scenario: Member needs beds
- **WHEN** Anna Becker of the section "Alto" accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan`

#### Scenario: Pending invitation
- **WHEN** a member was notified and has not answered
- **THEN** the row holds the names, the section, the status Pending and empty cells otherwise

#### Scenario: Member not notified yet
- **WHEN** Anna Becker of the section "Alto" stands at the gathering through the line-up of its project and was not notified yet
- **THEN** the row in English reads `Becker,Anna,Alto,not notified yet,,,,,,,` and in German `Becker,Anna,Alto,noch nicht benachrichtigt,,,,,,,`

#### Scenario: Member without a section
- **WHEN** a member has no section
- **THEN** the third cell of the row is empty

#### Scenario: Ensemble without sections
- **WHEN** an organizer downloads the file while the ensemble has no section
- **THEN** the heading row still has the column for the section and every section cell is empty

#### Scenario: Section name that looks like a formula
- **WHEN** organizers named a section `=Alto`
- **THEN** its cell reads `'=Alto`

### Requirement: Withdraw period of taking off a gathering
"Take off this gathering" SHALL never ask. It SHALL turn into "Withdraw removal", in German "Herausnehmen widerrufen", with the seconds left for ten seconds, as "Withdraw instead of confirm" of `user-interface` describes. While the period runs a region with `role="status"` SHALL say that the member is taken off shortly, that the button withdraws it and that the overview of the gathering opens afterwards. While the time stands, the first sentence SHALL instead say that the member is not taken off this gathering while the time stands still, and the other sentences SHALL stay.

#### Scenario: Start the period
- **WHEN** an organizer presses "Take off this gathering" on the page of the invitation of Clara Grün
- **THEN** the button reads "Withdraw removal" with the seconds left behind `aria-hidden` and keeps the variant `outline` and the focus, "Pause the time" stands next to it, the region reads "Clara Grün will be taken off this gathering shortly. Press the button again to withdraw it. The overview of the gathering opens afterwards.", in German "Clara Grün wird gleich von diesem Treffen genommen. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Übersicht des Treffens.", and no request goes out

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time"
- **THEN** the region reads "Clara Grün is not taken off this gathering while the time stands still. Press the button again to withdraw it. The overview of the gathering opens afterwards.", in German "Clara Grün wird nicht von diesem Treffen genommen, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Übersicht des Treffens.", and after "Let the time run" it reads "Clara Grün will be taken off this gathering shortly. Press the button again to withdraw it. The overview of the gathering opens afterwards." again

#### Scenario: Withdraw
- **WHEN** the organizer presses "Withdraw removal" within ten seconds at the gathering "Probe"
- **THEN** no request goes out and the region reads "Clara Grün stays at Probe.", in German "Clara Grün steht weiter an Probe."

### Requirement: Further filters of the overview
In a narrow container the groups "Sections", in German "Register", "Beds", in German "Betten", and "Car", in German "Auto", SHALL sit in a disclosure "More filters", in German "Weitere Filter", whose trigger is a button with the edge of a control and a chevron and names the active filters, such as "(1 active)", in German "(1 aktiv)". In a wide container they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Section chip in a narrow page
- **WHEN** an organizer turns on "Alto" and "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (2 active)", in German "Weitere Filter (2 aktiv)"

### Requirement: Folding the staffing block
In a container narrower than 48rem the staffing block SHALL fold. Its heading SHALL then be a disclosure whose trigger is a button with the edge of a control and a chevron and, while folded, name the number of sections next to the heading, such as "13 sections", in German "13 Register", where the row "No section" does not count. Without a remembered choice it SHALL open unfolded with up to 6 sections and folded with more.

#### Scenario: Many sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the block is folded and its heading reads "Staffing", in German "Besetzung", with "13 sections", in German "13 Register"

#### Scenario: Few sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 4 sections and a member has no section
- **THEN** the block is unfolded
