## MODIFIED Requirements

### Requirement: Change a response
A member SHALL be able to change a response through the same link until the deadline for responses has passed or, without a deadline, until the first day of the gathering begins in the time zone of the instance. After the deadline has passed and before the first day begins, the member SHALL only be able to decline, as the requirement "Decline after the deadline" describes. After the gathering has begun the link SHALL show the response without a form.

#### Scenario: Change from tentative to accepted
- **WHEN** a member who answered tentative opens the link again, presses "Antwort ändern" and chooses accepted
- **THEN** the form shows the earlier values and Adunata stores the new status

#### Scenario: Open the link after the start
- **WHEN** a member opens the personal link on the first day of the gathering
- **THEN** Adunata shows the stored response and offers no form

#### Scenario: Change on the last day to answer
- **WHEN** today is 6 March 2027, the gathering has the first day 14 March 2027 and a deadline of 7 days and a member changes the response to accepted
- **THEN** Adunata stores the new status

### Requirement: Overview for organizers
Adunata SHALL show organizers every invitation of a gathering with member, status, period, beds, car, comment and who made the last change. The car column SHALL show the free seats for a member with a car, "no car" for a member without one and a dash for a response without a statement.

#### Scenario: Plan beds
- **WHEN** two members need one bed each and one member offers three beds
- **THEN** the overview shows two beds needed and three beds offered

#### Scenario: Plan rides
- **WHEN** one member arrives by car with 3 free seats, one by car with 0 free seats, one without a car and one accepted response has no statement about a car
- **THEN** the overview shows 2 cars and 3 free seats, the rows read "3 free seats", "0 free seats", "no car" and "–", and the German interface reads "kein Auto" for the member without a car

#### Scenario: Filter by status
- **WHEN** an organizer filters the overview by pending
- **THEN** the overview lists only the members who have not answered yet

### Requirement: Remind action on the overview
While the first day of a gathering has not begun in the time zone of the instance, the gathering is not cancelled and at least one invitation is pending with an active link, the overview SHALL offer a button next to the status filter that names the number of these members, "Remind N members" in English and "N Mitglieder erinnern" in German. The overview SHALL take whether the gathering has begun from the server, not from the clock of the browser.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering with three pending invitations, one of them with a revoked link
- **THEN** the overview shows the button "Remind 2 members"

#### Scenario: Go back
- **WHEN** an organizer clicks the button and then goes back in the dialog
- **THEN** the dialog closes and Adunata queues no mail

#### Scenario: Confirm
- **WHEN** an organizer clicks the button and confirms in the dialog
- **THEN** the dialog closes, the overview reloads and the page shows that 2 reminders were sent

#### Scenario: Server refuses
- **WHEN** an organizer confirms and the server refuses or fails
- **THEN** the dialog stays open and names the failure

#### Scenario: Nobody to remind
- **WHEN** no invitation of the gathering is pending with an active link
- **THEN** the overview shows no remind button

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended
- **THEN** the overview shows no remind button

#### Scenario: Gathering has begun
- **WHEN** the server reports that the gathering has begun and one invitation is pending with an active link
- **THEN** the overview shows no remind button

### Requirement: Calendar file on the response page
The response page SHALL offer the button "Add to calendar" ("In Kalender eintragen") to a member whose response is accepted or tentative, as long as the last day of the gathering has not passed in the time zone of the instance. It SHALL offer it also when the gathering is cancelled. It SHALL not offer it to a member who declined or has not answered, nor after the gathering has ended. The button SHALL save the file as `gathering.ics`.

#### Scenario: Accepted member adds the gathering
- **WHEN** a member who accepted opens the personal link of a gathering that has not ended and presses "Add to calendar"
- **THEN** the browser saves `gathering.ics`, which the route served with the media type `text/calendar; charset=utf-8`

#### Scenario: Tentative member of a cancelled gathering
- **WHEN** a member who accepted tentatively opens the personal link of a cancelled gathering whose last day has not passed
- **THEN** the page offers "Add to calendar" and the file holds `STATUS:CANCELLED`

#### Scenario: Declined or pending member
- **WHEN** a member who declined or has not answered opens the personal link
- **THEN** the page shows no button and `GET /api/invitation/calendar` with that secret answers 404

#### Scenario: Gathering has ended
- **WHEN** a member who accepted opens the personal link after the last day, cancelled or not
- **THEN** the page shows no button and the route answers 404

#### Scenario: No secret
- **WHEN** `GET /api/invitation/calendar` is called without a valid secret
- **THEN** it answers 404 and the response holds no data of a gathering

### Requirement: Content of the calendar file
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART;VALUE=DATE`, `DTEND;VALUE=DATE`, `SUMMARY`, `LOCATION`, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`.

#### Scenario: Gathering over three days
- **WHEN** a member downloads the file of "Rehearsal weekend" at "Music academy, Springfield" from 12 to 14 March 2027 with the description "Please bring your scores." and "We start with dinner." on two lines
- **THEN** the file holds `DTSTART;VALUE=DATE:20270312`, `DTEND;VALUE=DATE:20270315`, `SUMMARY:Rehearsal weekend`, `LOCATION:Music academy\, Springfield`, `DESCRIPTION:Please bring your scores.\nWe start with dinner.`, `STATUS:CONFIRMED` and `TRANSP:OPAQUE`, each line ends with CRLF and the file holds no `METHOD`, `URL` or `ATTENDEE`

#### Scenario: Gathering of one day
- **WHEN** a gathering lasts only 12 March 2027
- **THEN** the file holds `DTSTART;VALUE=DATE:20270312` and `DTEND;VALUE=DATE:20270313`

#### Scenario: Gathering without description
- **WHEN** a gathering has no description
- **THEN** the file holds no line `DESCRIPTION`

#### Scenario: Long title with umlauts
- **WHEN** a title of 200 characters with umlauts is written
- **THEN** no line of the file exceeds 75 octets before its CRLF, each continuation line starts with one space, every line is valid UTF-8 and unfolding gives the escaped title back

### Requirement: Identity and updates of the calendar entry
The `UID` SHALL be a UUID of version 5 per RFC 4122 in the namespace `81aa7074-4fe3-41aa-8af7-5d34430bdd9d` with the name `gathering:<id>:<created>`, where `<id>` is the id of the gathering and `<created>` is its creation time as microseconds since the Unix epoch in decimal digits. It SHALL be the same for every member and every download of a gathering.

#### Scenario: Stable UID
- **WHEN** the name `gathering:7:1799571600123456` is hashed in that namespace
- **THEN** the `UID` is `32d095c3-d573-5219-bd27-a2702c08aa6a`

#### Scenario: Entry after two changes
- **WHEN** an organizer changes a gathering twice and a member downloads the file
- **THEN** the file holds `SEQUENCE:2`, `DTSTAMP` and `LAST-MODIFIED` equal to the time of the second change and `CREATED` equal to the creation time, and the `UID` is the same as before the changes

#### Scenario: Cancellation raises the sequence
- **WHEN** an organizer cancels a gathering that was never changed
- **THEN** the file holds `SEQUENCE:1` and `STATUS:CANCELLED`

#### Scenario: Gathering created before the migration
- **WHEN** the migration runs on a database with an existing gathering
- **THEN** its `version` is 0 and its `changed_at` equals its `created_at`

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, status, arrival, departure, beds needed, beds offered, free seats and comment, in this order. Each cell SHALL hold one plain value. Arrival and departure SHALL be wall-clock times of the instance in the form `YYYY-MM-DD HH:MM` in every language, and empty when the member stated none. Beds needed and beds offered SHALL be whole numbers, and empty when the response neither needs nor offers beds.

#### Scenario: Member needs beds
- **WHEN** Anna Becker accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,vegan`

#### Scenario: Member offers beds
- **WHEN** a member accepted and offers 3 beds
- **THEN** the beds needed cell of the row is empty and the beds offered cell holds `3`

#### Scenario: Full car
- **WHEN** a member accepted with a car and 0 free seats
- **THEN** the free seats cell holds `0`

#### Scenario: Pending invitation
- **WHEN** a member has not answered
- **THEN** the row holds the names, the status Pending and empty cells otherwise

#### Scenario: Only an arrival stated
- **WHEN** a member stated an arrival on 14 March 2027 at 18:00 and no departure
- **THEN** the arrival cell holds `2027-03-14 18:00` and the departure cell is empty

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "Ich sage ab" with no choice made. The button SHALL reveal the optional comment and "Absage speichern".

#### Scenario: Open the link after the deadline
- **WHEN** today is 7 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "Die Frist ist abgelaufen", the acceptance in a paragraph of its own, the attendees and the button "Ich sage ab", and no choice group

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "Ich sage ab", enters the comment "Krank" and presses "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Confirmation of a late decline
- **WHEN** a member saves a decline after the deadline
- **THEN** the form gives way to a success alert with the heading "Antwort gespeichert" and a list of the saved values, without the sentence on how long the response can change and without the button "Antwort ändern"

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Deine Antwort: Nein" and offers no button

#### Scenario: Decline without an earlier answer
- **WHEN** the deadline has passed and a member who never answered declines
- **THEN** Adunata stores the status declined

#### Scenario: Accept after the deadline
- **WHEN** the deadline has passed and a request `PUT /api/invitation/response` through the personal link sends the status accepted or tentative
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}` and the stored response stays as it was

#### Scenario: Begun wins over the deadline
- **WHEN** the deadline has passed and the first day has begun and a member opens the link
- **THEN** the link reports the state `begun` and a decline is refused with the error code `begun`

#### Scenario: Cancelled wins over the deadline
- **WHEN** the deadline of a cancelled gathering has passed and a member opens the link
- **THEN** the link reports the state `cancelled`

#### Scenario: Organizer after the deadline
- **WHEN** the deadline has passed and an organizer records an acceptance on a member's behalf
- **THEN** Adunata stores the acceptance

### Requirement: Car and free seats
A member who accepts or accepts tentatively SHALL state whether they arrive by car. A member who arrives by car SHALL state how many seats are free, not counting the driver, as a whole number from 0 to 8. 0 SHALL still count as a car. Without a car the response SHALL hold no count.

#### Scenario: Car with free seats
- **WHEN** a member accepts and states a car with 3 free seats
- **THEN** Adunata stores `car` true and `freeSeats` 3 for that response

#### Scenario: Full car
- **WHEN** a member accepts tentatively and states a car with 0 free seats
- **THEN** Adunata stores `car` true and `freeSeats` 0

#### Scenario: No car
- **WHEN** a member accepts, states no car and sends `freeSeats` 2
- **THEN** Adunata stores `car` false and no count

#### Scenario: Coming without an answer
- **WHEN** a member sends `{"status":"accepted","beds":"none"}` without `car`
- **THEN** Adunata answers 422 with `{"errors":[{"field":"car","code":"required"}]}` and the form marks the car question

#### Scenario: Car without a count
- **WHEN** a member accepts with `car` true and no `freeSeats`
- **THEN** Adunata answers 422 with the error `required` on the field `freeSeats`

#### Scenario: Count out of range
- **WHEN** a member accepts with `car` true and `freeSeats` 9 or -1
- **THEN** Adunata answers 422 with the error `invalid` on the field `freeSeats` and stores nothing

#### Scenario: Response from before the change
- **WHEN** a member opens the link of an accepted response that has no statement about a car
- **THEN** neither choice of the car question is selected, and saving it as accepted without an answer fails with the error `required` on `car`

#### Scenario: Organizer states the car
- **WHEN** an organizer enters an acceptance with a car and 2 free seats for a member
- **THEN** Adunata stores the car and the 2 free seats for that response

## ADDED Requirements

### Requirement: Stored values when the link opens again
Adunata SHALL show the stored values when the member opens the link again.

#### Scenario: Link opened again
- **WHEN** a member opens the link again after a response
- **THEN** Adunata shows the stored values

### Requirement: Totals of the overview
The overview SHALL show the count per status, the total of beds needed and beds offered, the number of cars and the total of free seats. A response without a statement about a car SHALL add to neither total.

#### Scenario: Counts and totals
- **WHEN** an organizer opens the overview of a gathering
- **THEN** the overview shows the count per status, the total of beds needed and beds offered, the number of cars and the total of free seats

#### Scenario: Response without a statement about a car
- **WHEN** a response has no statement about a car
- **THEN** it adds to neither total

### Requirement: Failed invitation mail in the overview
The overview SHALL show an invitation whose mail failed for good and offer to resend it.

#### Scenario: Invitation with a failed mail
- **WHEN** the mail of an invitation failed for good
- **THEN** the overview shows the invitation and offers to resend it

### Requirement: Confirmation before reminders are sent
A click on the remind button SHALL open a dialog that names the number of members, says that each of them receives a new link and that the old link stops working, and offers to confirm or to go back. Adunata SHALL send nothing before the organizer confirms.

#### Scenario: Dialog after the click
- **WHEN** an organizer clicks the remind button
- **THEN** a dialog opens that names the number of members, says that each of them receives a new link and that the old link stops working, and offers to confirm or to go back

#### Scenario: Nothing sent before confirmation
- **WHEN** the dialog is open and the organizer has not confirmed
- **THEN** Adunata sends nothing

### Requirement: Outcome of the remind action
After the server accepts, the dialog SHALL close, the overview SHALL reload and the page SHALL show the number of reminders queued. If the server refuses or fails, the dialog SHALL stay open and name the failure.

#### Scenario: Server accepts
- **WHEN** an organizer confirms and the server accepts
- **THEN** the dialog closes, the overview reloads and the page shows the number of reminders queued

#### Scenario: Server refuses or fails
- **WHEN** an organizer confirms and the server refuses or fails
- **THEN** the dialog stays open and names the failure

### Requirement: Components of the remind action
The remind button and the dialog SHALL be shadcn components.

#### Scenario: Shadcn components
- **WHEN** the overview offers the remind action
- **THEN** the button and the dialog are shadcn components

### Requirement: Note next to the calendar button
Next to the button "Add to calendar" one sentence SHALL state that the calendar does not follow later changes on its own and that a new download replaces the entry.

#### Scenario: Sentence beside the button
- **WHEN** the response page shows the button "Add to calendar"
- **THEN** one sentence next to it states that the calendar does not follow later changes on its own and that a new download replaces the entry

### Requirement: Route of the calendar file
The route `GET /api/invitation/calendar` SHALL expect the secret of the personal link in the header `Authorization` and SHALL answer 404 when the link is unknown or revoked or when the page offers no file.

#### Scenario: Secret in the header
- **WHEN** a request calls `GET /api/invitation/calendar` with the secret of an active personal link in the header `Authorization` and the page offers a file
- **THEN** the route serves the file

#### Scenario: Unknown or revoked link
- **WHEN** the route is called with the secret of an unknown or revoked link
- **THEN** it answers 404

#### Scenario: Page offers no file
- **WHEN** the route is called with the secret of a link whose page offers no file
- **THEN** it answers 404

### Requirement: Dates in the calendar file
`DTSTART` SHALL be the first day and `DTEND` the day after the last day.

#### Scenario: Start and end of the entry
- **WHEN** a member downloads the calendar file of a gathering
- **THEN** `DTSTART` is the first day and `DTEND` is the day after the last day

### Requirement: Status in the calendar file
`STATUS` SHALL be `CANCELLED` for a cancelled gathering and `CONFIRMED` otherwise.

#### Scenario: Cancelled gathering
- **WHEN** a member downloads the file of a cancelled gathering
- **THEN** `STATUS` is `CANCELLED`

#### Scenario: Gathering that is not cancelled
- **WHEN** a member downloads the file of a gathering that is not cancelled
- **THEN** `STATUS` is `CONFIRMED`

### Requirement: Properties left out of the calendar file
The calendar file SHALL hold no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL`, `VALARM` or `VTIMEZONE`, and nothing of the member.

#### Scenario: No excluded property
- **WHEN** a member downloads the calendar file of a gathering
- **THEN** the file holds no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL`, `VALARM` or `VTIMEZONE` and nothing of the member

### Requirement: Line ends of the calendar file
Every line of the calendar file SHALL end with CRLF.

#### Scenario: CRLF at every line end
- **WHEN** a member downloads the calendar file
- **THEN** every line ends with CRLF

### Requirement: Escaping and folding in the calendar file
Text in the calendar file SHALL escape backslash, comma and semicolon with a backslash and write a line break as `\n`. A line longer than 75 octets SHALL be folded without splitting a UTF-8 character.

#### Scenario: Escaped characters
- **WHEN** a text holds a backslash, a comma, a semicolon or a line break
- **THEN** the file escapes backslash, comma and semicolon with a backslash and writes the line break as `\n`

#### Scenario: Folded long line
- **WHEN** a line is longer than 75 octets
- **THEN** the file folds it without splitting a UTF-8 character

### Requirement: Sequence of the calendar entry
`SEQUENCE` SHALL count the stored changes and cancellations of the gathering, starting at 0. Every stored change of a gathering and its cancellation SHALL raise `SEQUENCE` by one and set the time of the last change.

#### Scenario: Start of the count
- **WHEN** a gathering was never changed or cancelled
- **THEN** `SEQUENCE` is 0

#### Scenario: Change or cancellation raises the count
- **WHEN** an organizer stores a change of a gathering or cancels it
- **THEN** `SEQUENCE` rises by one and the time of the last change is set

### Requirement: Timestamps of the calendar entry
`DTSTAMP` and `LAST-MODIFIED` SHALL be the time of the last stored change, and `CREATED` the creation time, each in UTC as `YYYYMMDDTHHMMSSZ`.

#### Scenario: Timestamps in the file
- **WHEN** a member downloads the calendar file of a gathering
- **THEN** `DTSTAMP` and `LAST-MODIFIED` hold the time of the last stored change and `CREATED` holds the creation time, each in UTC as `YYYYMMDDTHHMMSSZ`

### Requirement: Free seats column of the CSV file
In the CSV file free seats SHALL be a whole number for a member with a car, 0 included, and empty without a car or without a statement.

#### Scenario: Member with a car
- **WHEN** a member has a car
- **THEN** the free seats cell holds a whole number, 0 included

#### Scenario: No car or no statement
- **WHEN** a member has no car or made no statement about a car
- **THEN** the free seats cell is empty

### Requirement: No decline button for a declined member
Once the deadline has passed, a member who already declined SHALL see no button to decline.

#### Scenario: Member has declined
- **WHEN** the deadline has passed and a member who already declined opens the link
- **THEN** the page shows no button to decline

### Requirement: Storing a decline after the deadline
Once the deadline has passed and the first day has not begun, a member without a response SHALL be able to decline too. Adunata SHALL store a decline from the member, with its comment.

#### Scenario: Member without a response
- **WHEN** the deadline has passed, the first day has not begun and a member without a response declines
- **THEN** Adunata stores the decline

#### Scenario: Decline with a comment
- **WHEN** the deadline has passed, the first day has not begun and a member declines with a comment
- **THEN** Adunata stores the decline with its comment

### Requirement: Refuse other statuses after the deadline
Once the deadline has passed and the first day has not begun, Adunata SHALL refuse every other status from the member with status 422 and the error code `deadlinePassed` on the field `gathering` and store nothing.

#### Scenario: Other status refused
- **WHEN** the deadline has passed, the first day has not begun and a member sends a status other than declined
- **THEN** Adunata answers with status 422 and the error code `deadlinePassed` on the field `gathering` and stores nothing

### Requirement: Precedence of the link states
The states of the personal link SHALL take precedence in this order: cancelled, ended, begun, `deadlinePassed`, open.

#### Scenario: Several states apply
- **WHEN** more than one state of the personal link applies
- **THEN** the state that comes first in the order cancelled, ended, begun, `deadlinePassed`, open takes precedence

### Requirement: Response form of organizers after the deadline
The response form of organizers SHALL stay as it is.

#### Scenario: Organizer form unchanged
- **WHEN** the deadline has passed and an organizer uses the response form
- **THEN** the form stays as it is

### Requirement: Validation of the car statement
Adunata SHALL reject a missing answer, a missing count and a count outside 0 to 8 on the server and in the form and mark the field.

#### Scenario: Invalid car statement
- **WHEN** a member sends a missing answer, a missing count or a count outside 0 to 8
- **THEN** Adunata rejects it on the server and in the form and marks the field

### Requirement: Car fields of the API
The API SHALL carry the answer in the field `car`, a boolean or null, and the count in the field `freeSeats`, a number or null.

#### Scenario: Fields of a response
- **WHEN** the API carries a response with a car statement
- **THEN** the answer is in the field `car`, a boolean or null, and the count is in the field `freeSeats`, a number or null

### Requirement: Responses from before the car statement
A response stored before this change SHALL have no statement about a car, and its form SHALL open with the question unanswered.

#### Scenario: Older response
- **WHEN** a member opens the form of a response stored before this change
- **THEN** the response has no statement about a car and the form opens with the question unanswered
