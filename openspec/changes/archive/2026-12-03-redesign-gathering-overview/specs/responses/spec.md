## MODIFIED Requirements

### Requirement: Overview for organizers
Adunata SHALL show organizers every invitation of a gathering as a row with the linked name, the status, a presence bar for an accepted or tentative member and the details: the period in words unless it is the whole gathering, beds, car and comment. The car detail SHALL read "Auto, N Plätze frei" for a member with a car and "ohne Auto" for a member without one, and SHALL be left out for a response without a statement. The status chips SHALL filter the rows by status.

#### Scenario: Plan beds
- **WHEN** two members need one bed each and one member offers three beds
- **THEN** the overview shows two beds needed and three beds offered

#### Scenario: Plan rides
- **WHEN** one member arrives by car with 3 free seats, one by car with 0 free seats, one without a car and one accepted response has no statement about a car
- **THEN** the summary reads "2 Autos mit 3 freien Plätzen", the rows read "Auto, 3 Plätze frei", "Auto, kein Platz frei" and "ohne Auto", and the fourth row names no car

#### Scenario: Filter by status
- **WHEN** an organizer chooses the chip "Offen"
- **THEN** the overview lists only the members who have not answered yet

#### Scenario: Comment
- **WHEN** a member left the comment "Leider im Urlaub."
- **THEN** the member's row shows the comment in quotation marks

### Requirement: Totals of the overview
The overview SHALL open with a summary: the heading "N von M haben geantwortet", a tally bar of accepted, tentative and declined, the count per status, one sentence about beds and one about cars. The sentence about beds SHALL name people and beds, such as "3 Personen brauchen 4 Betten, eine Person bietet 3." The number of people who need beds SHALL count the rows that state a need for beds, the same rows the filter "Braucht Betten" shows. While fewer beds are offered than needed, the sentence SHALL end with a button such as "Ein Bett fehlt." that looks like a link and sets the filter "Braucht Betten". A response without a statement about a car SHALL add to neither total of cars and free seats.

#### Scenario: Counts and totals
- **WHEN** an organizer opens the overview of a gathering with 5 accepted, 2 tentative, 2 declined and 5 pending invitations
- **THEN** the summary reads "9 von 14 haben geantwortet" and "5 Zusagen", "2 Vorläufig", "2 Absagen" and "5 Offen"

#### Scenario: Same numbers for beds
- **WHEN** three members need 1, 1 and 2 beds and one member offers 3
- **THEN** the summary reads "3 Personen brauchen 4 Betten, eine Person bietet 3. Ein Bett fehlt.", the chip reads "Braucht Betten 3" and the three rows read "braucht ein Bett", "braucht ein Bett" and "braucht 2 Betten"

#### Scenario: Missing bed sets the filter
- **WHEN** an organizer activates "Ein Bett fehlt."
- **THEN** the filter "Braucht Betten" is on, shown and focused, and the list shows only the three members who need beds

#### Scenario: Response without a statement about a car
- **WHEN** a response has no statement about a car
- **THEN** it adds to neither total

### Requirement: Remind action on the overview
While the first day of a gathering has not begun in the time zone of the instance, the gathering is not cancelled and at least one invitation is pending with an active link, the summary of the overview SHALL offer a button that names the number of these members, "Remind N members" in English and "N Mitglieder erinnern" in German. The overview SHALL take whether the gathering has begun from the server, not from the clock of the browser.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering with three pending invitations, one of them with a revoked link
- **THEN** the summary shows the button "Remind 2 members"

#### Scenario: Go back
- **WHEN** an organizer clicks the button and then goes back in the dialog
- **THEN** the dialog closes and Adunata queues no mail

#### Scenario: Confirm
- **WHEN** an organizer clicks the button and confirms in the dialog
- **THEN** the dialog closes, the overview reloads and the page shows a success alert that 2 reminders were sent

#### Scenario: Server refuses
- **WHEN** an organizer confirms and the server refuses or fails
- **THEN** the dialog stays open and shows an error alert

#### Scenario: Nobody to remind
- **WHEN** no invitation of the gathering is pending with an active link
- **THEN** the overview shows no remind button

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended
- **THEN** the overview shows no remind button

#### Scenario: Gathering has begun
- **WHEN** the server reports that the gathering has begun and one invitation is pending with an active link
- **THEN** the overview shows no remind button

### Requirement: Failed invitation mail in the overview
The overview SHALL show an invitation whose mail failed for good and offer to resend it. The summary SHALL name the number of failed mails, such as "1 Mail gescheitert", with the sign of a warning.

#### Scenario: Invitation with a failed mail
- **WHEN** the mail of an invitation failed for good
- **THEN** the overview shows the invitation, offers to resend it and the summary reads "1 Mail gescheitert"

## REMOVED Requirements

### Requirement: Actions column of the overview
**Reason**: The overview is no longer a table, so it has no actions column. The notice and the resend button move into the row of the member.
**Migration**: "Notice in a row of the overview" carries the behaviour.

## ADDED Requirements

### Requirement: Head of the overview
The overview SHALL show on the page colour, in this order, the place in italics with month and year, the title as main heading with the action "Treffen bearbeiten" while the gathering is neither ended nor cancelled, the day strip, the line about the last day to answer and the description. A cancelled gathering SHALL show its day strip with a dashed edge and the line "Abgesagt". An ended gathering SHALL show the line "Das Treffen ist vorbei." in German and "This gathering is over." in English.

#### Scenario: Open gathering
- **WHEN** an organizer opens the overview of a gathering at Kloster Drübeck in March 2027
- **THEN** the page shows "Kloster Drübeck, März 2027" in italics, then the title as `h1`, then the day strip, and no section surrounds them

#### Scenario: Ended gathering
- **WHEN** an organizer opens the overview of a gathering that has ended
- **THEN** the page shows "Das Treffen ist vorbei." and neither the action to edit nor the actions to invite, remind, resend and cancel

### Requirement: Search and filters of the overview
The overview SHALL offer a search field that keeps the rows whose first or last name contains the term, ignoring case. Next to the status chips it SHALL offer the chips "Braucht Betten N" and "Bietet Betten N" in the group "Betten" and "Mit Auto N" and "Ohne Auto N" in the group "Auto", which switch on and off on their own. Chips within one group SHALL add rows, and groups and the search SHALL narrow the rows.

#### Scenario: Search by name
- **WHEN** an organizer types "berg" into the search
- **THEN** the list shows "Anna Bergmann" and no member whose name lacks "berg"

#### Scenario: Two groups
- **WHEN** an organizer turns on "Braucht Betten" and "Ohne Auto"
- **THEN** the list shows only members who need beds and have no car

### Requirement: Further filters of the overview
In a narrow container the groups "Betten" and "Auto" SHALL sit in a disclosure "Weitere Filter" with a visible triangle that names the active filters, such as "(1 aktiv)". In a wide container they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Braucht Betten" in a container narrower than 48rem
- **THEN** the disclosure reads "Weitere Filter (1 aktiv)"

### Requirement: View of the overview
The overview SHALL sort its rows by name or by arrival, with a select "Sortieren nach" whose options are "Name" and "Anreise", and SHALL group them by status under `h2` headings such as "Zugesagt (5)" while the checkbox "Nach Status gruppieren" is on. It is on and sorted by name when the page opens. Sorting by arrival SHALL put members without an arrival last and break ties by name.

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members
- **THEN** a heading of level 2 reads "Zugesagt (5)" above their rows

#### Scenario: Without groups
- **WHEN** the organizer turns off "Nach Status gruppieren"
- **THEN** the list shows every row in one list without status headings

### Requirement: Count of the overview list
Above the list the overview SHALL name, in a live region, how many rows it shows and which filters and search apply. Without filter and search it SHALL read "14 Einladungen". With them it SHALL read, for example, "3 von 14 Einladungen: Zusagen, Braucht Betten, Suche „Ann“".

#### Scenario: Filtered
- **WHEN** an organizer chooses "Zusagen" of 14 invitations with 5 accepted
- **THEN** the count reads "5 von 14 Einladungen: Zusagen"

### Requirement: Rows of the overview
In a wide container the rows SHALL show name, status, presence bar and details in columns. In a narrow container a row SHALL stack, with name and status on its first line. The labels of the days SHALL stand above the rows of each group that holds a presence bar, also in a wide container. The presence bar SHALL stay an image named by the period in words. A period that lies outside the days SHALL show the notice "außerhalb der Tage".

#### Scenario: Fourteen days
- **WHEN** an organizer opens the overview of a gathering of 14 days at 1280 px
- **THEN** the labels of the days stand above the rows of each group with presence bars and the page scrolls only vertically

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 %
- **THEN** the page scrolls only vertically and every status label and button is complete

### Requirement: Notice in a row of the overview
For an invitation whose mail failed or whose link is revoked, the row SHALL show the notice "Mail gescheitert" or "Link widerrufen" after the sign of a warning, with no alert box, and, while the gathering is neither cancelled nor ended, the button "Neu senden" in German and "Resend" in English. The accessible name of the button SHALL name the member, such as "Mail neu senden an Emil Petersen". When the row lacks the space, the button SHALL move below the notice.

#### Scenario: Failed mail
- **WHEN** the invitation mail of Emil Petersen failed and the gathering is open
- **THEN** his row shows the sign of a warning and "Mail gescheitert" and a button with the accessible name "Mail neu senden an Emil Petersen"

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "Link widerrufen" and the button "Neu senden"

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the button SHALL disappear. If the server refuses or fails, the button SHALL stay and an error alert SHALL name the failure.

#### Scenario: Resend accepted
- **WHEN** an organizer resends and the server accepts
- **THEN** the button "Neu senden" disappears from that row

#### Scenario: Resend refused
- **WHEN** an organizer resends and the server refuses
- **THEN** the button stays and the row shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended or is cancelled and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button "Neu senden"

### Requirement: Gathering without invitations
An overview of an open gathering without invitations SHALL show, instead of summary, search, filters and list, a section "Noch niemand eingeladen" that says each member receives a mail with a personal link and offers to invite all active members or to choose members.

#### Scenario: No invitations
- **WHEN** an organizer opens the overview of an open gathering without invitations and 97 active members
- **THEN** the page shows "Noch niemand eingeladen", a primary button that invites all 97 active members and the choice of members, and no summary

### Requirement: Failures on the overview
A failure to resend, remind, invite or cancel SHALL show as an alert of the kind error.

#### Scenario: Invite fails
- **WHEN** an organizer invites all members and the server fails
- **THEN** an error alert names the failure next to the action

#### Scenario: Cancel fails
- **WHEN** an organizer confirms the cancellation and the server fails
- **THEN** the confirmation stays and an error alert names the failure
