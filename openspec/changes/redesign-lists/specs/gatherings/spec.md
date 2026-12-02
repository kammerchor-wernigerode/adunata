## MODIFIED Requirements

### Requirement: Gathering list
Adunata SHALL show organizers upcoming gatherings first, ordered by first day, and past gatherings separately. Adunata SHALL group past gatherings by the year of their first day, latest year first and latest gathering first within a year. Each year SHALL show its number of gatherings and SHALL open and close on its own. The client SHALL remember on the device which years the organizer opened or closed. A year without a remembered choice SHALL start open only if it is the latest year. Each row SHALL show a date block, the title as a link, the location and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline. A cancelled gathering SHALL show the label "Abgesagt" and one sentence with the number of members invited, never a tally bar.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings

#### Scenario: Years in order
- **WHEN** an organizer opens the gathering list with past gatherings whose first days lie in 2024, 2025 and 2026
- **THEN** Adunata shows the years 2026, 2025 and 2024 in this order as headings below "Past", each with the number of its gatherings

#### Scenario: Only the latest year starts open
- **WHEN** an organizer opens the gathering list on a device that remembers no choice, with past gatherings in 2024 and 2025 and none in the current year
- **THEN** Adunata shows the gatherings of 2025 with the latest first and keeps 2024 closed

#### Scenario: Several years open at once
- **WHEN** the year 2025 is open and the organizer opens the year 2024
- **THEN** Adunata shows the gatherings of both years

#### Scenario: Close a year
- **WHEN** the organizer closes an open year
- **THEN** Adunata hides its gatherings and still shows the year with its number of gatherings

#### Scenario: Remember open years
- **WHEN** an organizer closes 2025, opens 2024, leaves the gathering list and comes back on the same device
- **THEN** Adunata shows 2025 closed and 2024 open

#### Scenario: New latest year
- **WHEN** the device remembers choices for 2024 and 2025 and a gathering in 2026 has ended since
- **THEN** Adunata shows 2026 open and 2024 and 2025 as remembered

#### Scenario: Gathering over New Year
- **WHEN** a past gathering runs from 30 December 2025 to 2 January 2026
- **THEN** Adunata lists it in the year 2025

#### Scenario: Number of gatherings
- **WHEN** a year holds one past gathering and another year holds two
- **THEN** Adunata shows "1 gathering" and "2 gatherings" in English and "1 Treffen" and "2 Treffen" in German

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 members were invited
- **THEN** its row shows the label "Abgesagt" with a dashed edge, no tally bar and "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 Ja, 3 vielleicht, 6 Nein, 4 offen" and "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "Die Frist ist abgelaufen." below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Noch niemand eingeladen." and shows no tally bar

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one invitation, or none
- **THEN** its row reads "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

#### Scenario: Failure while loading
- **WHEN** the request for the gathering list fails
- **THEN** the page shows an alert of the kind error in place of the sections

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list without past gatherings
- **THEN** Adunata shows no year below "Past" and shows the message it shows for an empty section

## ADDED Requirements

### Requirement: Counts in the gathering list API
The response of `GET /api/gatherings` SHALL carry for each gathering in `upcoming` and `past` the gathering and its counts `accepted`, `tentative`, `declined` and `pending`. An invitation without a response SHALL count as pending, as in the totals of the overview. The sum of the four counts SHALL be the number of invitations of the gathering. Reading, creating and changing a single gathering SHALL keep their response.

#### Scenario: Counts match the overview
- **WHEN** a gathering has 5 accepted, 2 tentative, 2 declined and 5 invitations without a response
- **THEN** its entry in `GET /api/gatherings` carries the counts 5, 2, 2 and 5, the same as the totals of its overview

#### Scenario: No invitations
- **WHEN** a gathering has no invitations
- **THEN** its entry carries four counts of 0

#### Scenario: Single gathering unchanged
- **WHEN** an organizer reads a gathering with `GET /api/gatherings/{id}`
- **THEN** the response carries no counts
