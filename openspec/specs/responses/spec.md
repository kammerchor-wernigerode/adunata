# responses Specification

## Purpose
Lets invited members say whether and when they attend a gathering and what they need. Gives organizers the overview they plan with.

## Requirements

### Requirement: Response status
An invitation SHALL have one of the statuses pending, accepted, tentative or declined. It SHALL start as pending. A member SHALL be able to choose accepted, tentative or declined. A declined response SHALL have no period, beds, car, free seats or search for a ride, also when it is stored after the deadline, and the database SHALL refuse a declined response that holds one of them.

#### Scenario: Accept
- **WHEN** a member opens the personal link and chooses accepted
- **THEN** Adunata stores the status accepted for that invitation

#### Scenario: Decline
- **WHEN** a member chooses declined
- **THEN** Adunata stores the status declined and clears the period, the beds, the car, the free seats and the search for a ride of that response

#### Scenario: Decline after the deadline clears the car
- **WHEN** the deadline has passed and a member who accepted with a car and 3 free seats declines
- **THEN** the stored response has no car and no free seats

#### Scenario: Decline after the deadline clears the ride
- **WHEN** the deadline has passed and a member who accepted looking for a ride declines
- **THEN** the stored response has `car` null and the database row has `needs_ride` false

#### Scenario: Database refuses a declined ride
- **WHEN** a statement inserts a declined response with `needs_ride` true directly into the database
- **THEN** the database refuses it

### Requirement: Period of presence
A member who accepts or accepts tentatively SHALL be able to state when they arrive and when they leave, in steps of 30 minutes within the span of the gathering. The departure SHALL lie after the arrival. Without a stated period Adunata SHALL treat the member as present for the whole gathering. These times SHALL be wall-clock times at the place of the gathering without a time zone, and Adunata SHALL show them unchanged.

#### Scenario: Times shown unchanged
- **WHEN** the instance runs in the time zone Europe/Berlin and a member states 14 March 2027 at 18:00 as the arrival at a gathering in the time zone Europe/Helsinki
- **THEN** the form and the overview show 18:00, whatever time zone the browser or the server uses

#### Scenario: Time between the steps
- **WHEN** a member sends an arrival at 18:10
- **THEN** Adunata rejects the response and marks the arrival as invalid

#### Scenario: No period stated
- **WHEN** a member accepts without stating a period
- **THEN** organizers see the member as present from the first to the last day

#### Scenario: Period outside the gathering
- **WHEN** a member enters an arrival before the first day of the gathering
- **THEN** Adunata rejects the response and marks the arrival as invalid

#### Scenario: Leave before arrival
- **WHEN** a member enters a departure that lies before the arrival
- **THEN** Adunata rejects the response and marks the departure as invalid

#### Scenario: Leave at the time of arrival
- **WHEN** a request states the arrival and the departure as 14 March 2027 at 18:00
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and stores nothing

#### Scenario: Stored response with equal times
- **WHEN** a stored response has an arrival and a departure at the same time and the member opens the response page
- **THEN** the page shows both times

#### Scenario: Stored equal times saved again
- **WHEN** a request saves a response whose stored arrival and departure are equal without changing either time
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and keeps the stored response

### Requirement: Beds
A member who accepts or accepts tentatively SHALL state whether they need beds, offer beds or need none. A member who needs or offers beds SHALL state how many, from 1 to 20. The response form SHALL mark the field for the number of beds and the field for free seats as required whenever it shows them.

#### Scenario: Offer beds
- **WHEN** a member states that they offer two beds
- **THEN** Adunata stores an offer of two beds for that response

#### Scenario: Need without a count
- **WHEN** a member states that they need beds but gives no count
- **THEN** Adunata rejects the response and asks for the count

#### Scenario: Required number fields
- **WHEN** a member chooses to offer beds and to come by car in the response form
- **THEN** the field for the number of beds and the field for free seats both carry `aria-required="true"` and no attribute `required`, and leaving one empty shows the form's own message for that field

### Requirement: Comment
A member SHALL be able to add a comment of up to 2000 characters to a response with any status.

#### Scenario: Comment with a decline
- **WHEN** a member declines and adds a comment
- **THEN** Adunata stores the comment with the response

### Requirement: Change a response
A member SHALL be able to change a response through the same link until the deadline for responses has passed or, without a deadline, until the first day of the gathering begins in the time zone of the instance. After the deadline has passed and before the first day begins, the member SHALL only be able to decline, as the requirement "Decline after the deadline" describes. After the gathering has begun the link SHALL show the response without a form.

#### Scenario: Change from tentative to accepted
- **WHEN** a member who answered tentative opens the link again, presses "Change response", in German "Antwort ändern", and chooses accepted
- **THEN** the form shows the earlier values and Adunata stores the new status

#### Scenario: Open the link after the start
- **WHEN** a member opens the personal link on the first day of the gathering
- **THEN** Adunata shows the stored response and offers no form

#### Scenario: Change on the last day to answer
- **WHEN** today is 7 March 2027, the gathering has the first day 14 March 2027 and a deadline of 7 days and a member changes the response to accepted
- **THEN** Adunata stores the new status

### Requirement: Responses by organizers
An organizer SHALL be able to enter and change the response of any invitation with the same fields as the member, also after the gathering has begun. Adunata SHALL record whether the member or an organizer made the last change and when.

#### Scenario: Answer on a member's behalf
- **WHEN** a member accepts by phone and an organizer enters the acceptance
- **THEN** Adunata stores the acceptance and the overview shows that an organizer made the last change

#### Scenario: Member opens the link afterwards
- **WHEN** a member opens the personal link after an organizer changed the response before the gathering began
- **THEN** the page shows the values the organizer entered

### Requirement: Retention
Adunata SHALL delete comments 30 days and whole responses 365 days after the last day of a gathering. The operator SHALL be able to set each period in days or to keep the data. When the period for whole responses ends, Adunata SHALL delete the invitations of the gathering together with their responses and keep the gathering. The stored declines of asked members SHALL follow the same periods as the responses of their gathering.

#### Scenario: Default retention
- **WHEN** the operator configured no retention period and a gathering ended 31 days ago
- **THEN** its responses exist without their comments

#### Scenario: Keep everything
- **WHEN** the operator set both periods to keep the data and a gathering ended two years ago
- **THEN** its responses and comments still exist

#### Scenario: Responses expire
- **WHEN** the operator configured a retention period of 90 days for responses and a gathering ended 91 days ago
- **THEN** the gathering still exists without invitations and responses

#### Scenario: Comments expire
- **WHEN** the operator configured a retention period of 30 days for comments and a gathering ended 31 days ago
- **THEN** the responses of that gathering exist without their comments

#### Scenario: Stored declines of asked members expire
- **WHEN** the operator configured the default periods, an asked member declined a gathering of the project with a comment, that gathering ended first 31 and later 366 days ago and a later gathering of the project ended 30 days ago
- **THEN** the stored decline first exists without its comment and is then gone, while the member stays asked

### Requirement: Confirmation
Adunata SHALL confirm a stored response on the page right away. It SHALL send no mail for a response. The confirmation and the read-only view of a member's own response SHALL show the car with its free seats, that the member arrives without a car or that the member looks for a ride. They SHALL show nothing about a car for a response without a statement about a car, such as a decline.

#### Scenario: Save a response
- **WHEN** a member saves a response while the link is open
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", which takes the focus, followed by a list of the saved values, the sentence on how long the response can change and the button "Change response", in German "Antwort ändern"

#### Scenario: Confirmation names the period
- **WHEN** a member of a gathering of 3 days saves a period from Friday 18:00 to Sunday 15:00
- **THEN** the list names the period as "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00"

#### Scenario: Confirmation names the car
- **WHEN** a member with an English interface saves an acceptance with a car and 3 free seats
- **THEN** the confirmation names the car with 3 free seats

#### Scenario: Confirmation names the ride
- **WHEN** a member saves an acceptance looking for a ride
- **THEN** the list shows under "Car", in German "Auto", the value "Looking for a ride", in German "Suche Mitfahrgelegenheit"

#### Scenario: Return with a stored response
- **WHEN** a member with a stored response opens the link while it is open
- **THEN** the page shows the same list under the heading "Your response", in German "Deine Antwort", without a success alert, and offers "Change response", in German "Antwort ändern"

#### Scenario: Change after the confirmation
- **WHEN** the member presses "Change response", in German "Antwort ändern"
- **THEN** the form appears with every stored value chosen and the focus on the question for the status

#### Scenario: Read-only view names the car
- **WHEN** a member who accepted with a car and 2 free seats opens the personal link after the gathering has begun
- **THEN** the page shows the status and the car with 2 free seats

#### Scenario: Read-only view names the ride
- **WHEN** a member who accepted looking for a ride opens the personal link after the last day
- **THEN** the page reads "Your response: Yes, looking for a ride", in German "Deine Antwort: Ja, suche Mitfahrt"

### Requirement: Attendees visible to members
On the response page Adunata SHALL show a member the names of everyone invited to the same gathering who accepted or accepted tentatively. The page SHALL list them under the headings "Coming", in German "Dabei", and "Maybe", in German "Vielleicht", each with its count and a list of its own. It SHALL show only counts for declined and pending invitations. It SHALL never show another member's period, beds, car, free seats, search for a ride, comment or mail address.

#### Scenario: Member looks at attendees
- **WHEN** a member opens the personal link of a gathering with three accepted, one tentative and two declined invitations
- **THEN** the page shows "Coming (3)", in German "Dabei (3)", with a list of three names, "Maybe (1)", in German "Vielleicht (1)", with a list of one name and states that two declined

#### Scenario: Own response after saving
- **WHEN** a member accepts and saves
- **THEN** the list under "Coming", in German "Dabei", holds the member's name without a reload

#### Scenario: Comment of another member
- **WHEN** another invited member has added a comment
- **THEN** the page does not show that comment

#### Scenario: Car of another member
- **WHEN** another invited member accepted with a car and 4 free seats
- **THEN** neither the page nor the data the server sends for the personal link holds that car or its free seats

#### Scenario: Ride of another member
- **WHEN** another invited member accepted looking for a ride
- **THEN** neither the page nor the data the server sends for the personal link holds `ride` or any other sign of that search

### Requirement: Notice on the response page
The response page SHALL state below the question for the status that other invited members see the member's name and whether the member comes. It SHALL name the comment field "Comment (optional)", in German "Kommentar (freiwillig)", and ask "How many beds?", in German "Wie viele Betten?", and "How many seats are free, not counting you?", in German "Wie viele Plätze sind frei, ohne dich?", for the counts.

#### Scenario: Member reads the notice
- **WHEN** a member opens the response form
- **THEN** the page states that other invited members see the name and whether the member comes

#### Scenario: Notice at the car question
- **WHEN** a member chooses Ja and a car
- **THEN** neither the car question nor the comment field carries a hint about what only organizers see

### Requirement: Overview for organizers
Adunata SHALL show organizers every invitation of a gathering as a row with the linked name, the status, a presence bar for an accepted or tentative member and the details: the period in words unless it is the whole gathering, beds, car and comment. The status chips SHALL filter the rows by status.

#### Scenario: Plan beds
- **WHEN** two members need one bed each and one member offers three beds
- **THEN** the overview shows two beds needed and three beds offered

#### Scenario: Filter by status
- **WHEN** an organizer chooses the chip "Pending", in German "Offen"
- **THEN** the overview lists only the members who have not answered yet

#### Scenario: Comment
- **WHEN** a member left the comment "Leider im Urlaub."
- **THEN** the member's row shows the comment in quotation marks

### Requirement: Car detail in the overview
The car detail SHALL read "car, N free seats", in German "Auto, N Plätze frei", for a member with a car, "no car", in German "ohne Auto", for a member without one and "needs a ride", in German "sucht Mitfahrt", for a member who looks for a ride, and SHALL be left out for a response without a statement.

#### Scenario: Plan rides
- **WHEN** one member arrives by car with 3 free seats, one by car with 0 free seats, one without a car and one accepted response has no statement about a car
- **THEN** the summary reads "2 cars with 3 free seats", in German "2 Autos mit 3 freien Plätzen", the rows read "car, 3 free seats", in German "Auto, 3 Plätze frei", "car, no free seat", in German "Auto, kein Platz frei", and "no car", in German "ohne Auto", the fourth row names no car and the summary holds no sentence about rides

### Requirement: Ride demand in the summary
Below the car sentence the summary SHALL read "One member needs a ride.", in German "Ein Mitglied sucht eine Mitfahrt.", or "N members need a ride.", in German "N Mitglieder suchen eine Mitfahrt.", counting the attending members who look for a ride, and SHALL leave the sentence out when nobody does. Members who look for a ride SHALL add to neither the cars nor the free seats.

#### Scenario: Demand next to supply
- **WHEN** one member arrives by car with 3 free seats and two attending members look for a ride
- **THEN** the summary reads "One car with 3 free seats." and "2 members need a ride.", in German "2 Mitglieder suchen eine Mitfahrt.", the totals of the API hold `cars` 1, `freeSeats` 3 and `rides` 2, and the two rows read "needs a ride", in German "sucht Mitfahrt"

### Requirement: Remind action on the overview
While the first day of a gathering has not begun in the time zone of the instance, the gathering is not cancelled and at least one notified invitation is pending with an active link, of an active member when the gathering lies in a project, the summary of the overview SHALL offer a button that names the number of these members, "Remind N members", in German "N Mitglieder erinnern". The overview SHALL take whether the gathering has begun from the server, not from the clock of the browser.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering with three pending invitations, one of them with a revoked link
- **THEN** the summary shows the button "Remind 2 members"

#### Scenario: Not notified and inactive members are not counted
- **WHEN** an organizer opens the overview of an open gathering in a project with four pending invitations, one of them not notified and one of an inactive member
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

### Requirement: Calendar file on the response page
The response page SHALL offer the button "Add to calendar", in German "In Kalender eintragen", to a member whose response is accepted or tentative, also when the gathering is cancelled, as long as its last day has not passed in the time zone of the instance. It SHALL offer it to no other member. The button SHALL save the file as `gathering.ics`. The hint below the button SHALL be its accessible description.

#### Scenario: Accepted member adds the gathering
- **WHEN** a member who accepted opens the personal link of a gathering that has not ended and presses "Add to calendar"
- **THEN** the browser saves `gathering.ics`, which the route served with the media type `text/calendar; charset=utf-8`

#### Scenario: Hint describes the button
- **WHEN** a screen reader reads the button "Add to calendar"
- **THEN** the button's accessible description is the hint "Your calendar does not follow later changes on its own. A new download replaces the entry."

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
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION` only when the gathering has a place, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`.

#### Scenario: Gathering over three days
- **WHEN** a member downloads the file of "Rehearsal weekend" without times at the places "Music academy" and "Town hall Springfield" from 12 to 14 March 2027 with the description "Please bring your scores." and "We start with dinner." on two lines
- **THEN** the file holds `DTSTART;VALUE=DATE:20270312`, `DTEND;VALUE=DATE:20270315`, `SUMMARY:Rehearsal weekend`, `LOCATION:Music academy\, Town hall Springfield`, `DESCRIPTION:Please bring your scores.\nWe start with dinner.`, `STATUS:CONFIRMED` and `TRANSP:OPAQUE`, each line ends with CRLF and the file holds no `METHOD`, `URL` or `ATTENDEE`

#### Scenario: Gathering of one day
- **WHEN** a gathering without times lasts only 12 March 2027
- **THEN** the file holds `DTSTART;VALUE=DATE:20270312` and `DTEND;VALUE=DATE:20270313`

#### Scenario: Gathering without description
- **WHEN** a gathering has no description
- **THEN** the file holds no line `DESCRIPTION`

#### Scenario: Long title with umlauts
- **WHEN** a title of 200 characters with umlauts is written
- **THEN** no line of the file exceeds 75 octets before its CRLF, each continuation line starts with one space, every line is valid UTF-8 and unfolding gives the escaped title back

#### Scenario: Gathering without a place
- **WHEN** a gathering has no place
- **THEN** the file holds no line `LOCATION`, whether a member downloads it or a mail carries it

### Requirement: Places in the calendar file
`LOCATION` of the calendar file SHALL hold every place in order, joined by a comma and a space, with "Probably" once before all of them when the places are marked, and escaped like every text of the file.

#### Scenario: Marked places
- **WHEN** a member whose language is English downloads the file of a gathering at "Music academy" and "Town hall Springfield" with marked places
- **THEN** the file holds `LOCATION:Probably Music academy\, Town hall Springfield`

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

### Requirement: Overview as a CSV file
Adunata SHALL let an organizer download the overview of a gathering as a CSV file. The file SHALL hold a heading row and one row per invitation of the gathering, in the order of the overview, whatever status filter the page shows. It SHALL hold no row of totals. A failed download SHALL leave the page as it is, unless the session has ended. Without an organizer session the download SHALL fail with 401, and for an unknown gathering with 404.

#### Scenario: Every invitation
- **WHEN** an organizer filters the overview of a gathering with three invitations by pending and downloads the file
- **THEN** the file holds the heading row and three rows, one per invitation, and no row of totals

#### Scenario: Gathering without invitations
- **WHEN** an organizer downloads the file of a gathering without invitations
- **THEN** the file holds only the heading row

#### Scenario: No session
- **WHEN** a request without an organizer session asks for the file of a gathering
- **THEN** Adunata answers 401 and sends no file

#### Scenario: Unknown gathering
- **WHEN** an organizer asks for the file of a gathering that does not exist
- **THEN** Adunata answers 404

#### Scenario: Session expired while the overview is open
- **WHEN** an organizer searches the overview for "Anna", the session expires and the organizer presses "Download CSV"
- **THEN** the browser saves no file and the sign-in page opens

#### Scenario: Gathering deleted while the overview is open
- **WHEN** another organizer deletes the gathering while its overview is open and the organizer presses "Download CSV"
- **THEN** the browser saves no file, the address stays the same, and the overview still shows its rows

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, section, status, arrival, departure, beds needed, beds offered, free seats, seats needed and comment, in this order, also while the ensemble has no section. Each cell SHALL hold one plain value. The section cell SHALL hold the name of the section of the member and be empty for a member without one. Grouping on the page SHALL not change the order of the rows in the file.

#### Scenario: Member needs beds
- **WHEN** Anna Becker of the section "Alto" accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan`

#### Scenario: Pending invitation
- **WHEN** a member was notified and has not answered
- **THEN** the row holds the names, the section, the status Pending and empty cells otherwise

#### Scenario: Member without a section
- **WHEN** a member has no section
- **THEN** the third cell of the row is empty

#### Scenario: Ensemble without sections
- **WHEN** an organizer downloads the file while the ensemble has no section
- **THEN** the heading row still has the column for the section and every section cell is empty

#### Scenario: Section name that looks like a formula
- **WHEN** organizers named a section `=Alto`
- **THEN** its cell reads `'=Alto`

### Requirement: Status of a member not notified in the CSV file
The status cell of a member who is not notified yet and has no answer SHALL hold "not notified yet", in German "noch nicht benachrichtigt", the words the overview uses for that state, and never the status of a member who has a mail and has not answered. A member who is not notified yet and has an answer that an organizer entered SHALL keep the status of that answer.

#### Scenario: Member not notified yet
- **WHEN** Anna Becker of the section "Alto" stands at the gathering through the line-up of its project and was not notified yet
- **THEN** the row in English reads `Becker,Anna,Alto,not notified yet,,,,,,,` and in German `Becker,Anna,Alto,noch nicht benachrichtigt,,,,,,,`

### Requirement: Times and counts in the CSV file
Arrival and departure SHALL be wall-clock times at the place of the gathering, without a time zone, in the form `YYYY-MM-DD HH:MM` in every language, and empty when the member stated none. Beds needed and beds offered SHALL be whole numbers, and empty when the response neither needs nor offers beds. Seats needed SHALL hold `1` for a member who looks for a ride and be empty otherwise.

#### Scenario: Member offers beds
- **WHEN** a member accepted and offers 3 beds
- **THEN** the beds needed cell of the row is empty and the beds offered cell holds `3`

#### Scenario: Full car
- **WHEN** a member accepted with a car and 0 free seats
- **THEN** the free seats cell holds `0` and the seats needed cell is empty

#### Scenario: Member looks for a ride
- **WHEN** a member accepted looking for a ride
- **THEN** the free seats cell is empty and the seats needed cell holds `1`

#### Scenario: Only an arrival stated
- **WHEN** a member stated an arrival on 14 March 2027 at 18:00 and no departure
- **THEN** the arrival cell holds `2027-03-14 18:00` and the departure cell is empty

### Requirement: Language of the CSV file
The column headings and the status values of the file SHALL be in the language that the request names, which the client sets to the language of its interface. For a missing or unsupported language the file SHALL be in English.

#### Scenario: German interface
- **WHEN** an organizer with a German interface downloads the file
- **THEN** the heading row reads `Nachname,Vorname,Register,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar` and an accepted invitation has the status `Zugesagt`

#### Scenario: English interface
- **WHEN** an organizer with an English interface downloads the file
- **THEN** the heading row reads `Last name,First name,Section,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment`

#### Scenario: Unsupported language
- **WHEN** the request names the language `fr`
- **THEN** the headings and statuses are in English

### Requirement: Format of the CSV file
The file SHALL follow RFC 4180 with a comma as separator and CRLF between rows, encoded as UTF-8 that starts with a byte order mark. A cell that holds a comma, a double quote, a CR or an LF SHALL be enclosed in double quotes, with each double quote inside doubled.

#### Scenario: Byte order mark
- **WHEN** an organizer downloads the file
- **THEN** its first three bytes are `EF BB BF` and its rows end with CR LF

#### Scenario: Comment with special characters
- **WHEN** a comment reads `Late, "maybe"` followed by a line break and `Bring a tent`
- **THEN** its cell reads `"Late, ""maybe""` followed by an LF, `Bring a tent"` and a spreadsheet shows the comment unchanged

### Requirement: Guard against CSV injection
A cell whose value starts with `=`, `+`, `-`, `@`, a tab or a carriage return SHALL get an apostrophe in front before quoting.

#### Scenario: Formula in a comment
- **WHEN** a comment reads `=HYPERLINK("x")`
- **THEN** its cell reads `"'=HYPERLINK(""x"")"`

#### Scenario: Name starting with a minus
- **WHEN** a last name reads `-Smith`
- **THEN** its cell reads `'-Smith`

#### Scenario: Comment starting with a tab
- **WHEN** a comment starts with a tab followed by `note`
- **THEN** its cell starts with an apostrophe followed by the tab

### Requirement: Name of the CSV file
The file name SHALL be the title of the gathering, a space, its first day as `YYYY-MM-DD` and `.csv`. Each character of the title that is a control character or one of `/ \ : * ? " < > |` SHALL become `_`. The response SHALL name the file as attachment with an ASCII fallback, in which every other non-ASCII character also becomes `_`, and with the full name encoded as UTF-8.

#### Scenario: Title with umlaut, slash and quote
- **WHEN** an organizer downloads the file of the gathering `Probe "Süd"/Nord` with the first day 14 March 2027
- **THEN** the browser saves it as `Probe _Süd__Nord 2027-03-14.csv`, and the ASCII fallback in the header is `Probe _S_d__Nord 2027-03-14.csv`

### Requirement: Download link on the overview
The overview SHALL offer a link that downloads the file in the language of the interface, also for a cancelled or ended gathering, as long as the gathering has an invitation. The link SHALL be a shadcn component.

#### Scenario: Link and notice
- **WHEN** an organizer with an English interface opens the overview of a gathering with an invitation
- **THEN** the page shows the link "Download CSV" and the English notice next to it

#### Scenario: German interface
- **WHEN** an organizer with a German interface opens the overview of a gathering with an invitation
- **THEN** the page shows the link "Download CSV", in German "CSV herunterladen", its address names the language `de`, and the German notice is next to it

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended and has an invitation
- **THEN** the overview still shows the link and the notice

### Requirement: Notice about personal data next to the download link
Next to the download link the page SHALL show, without hover or click, the notice "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it.", in German "Die Datei enthält personenbezogene Daten. Sie wird nicht automatisch gelöscht, also lösche sie, sobald du sie nicht mehr brauchst."

#### Scenario: Text of the notice

- **WHEN** an organizer opens the overview of a gathering with an invitation
- **THEN** the page shows "The file holds personal data. It is not deleted automatically, so delete it once you no longer need it." next to the download link without hover or click

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "I decline", in German "Ich sage ab", with no choice made. The paragraph with the last day to answer SHALL hold no further sentence.

#### Scenario: Open the link after the deadline
- **WHEN** today is 8 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "The deadline has passed", in German "Die Frist ist abgelaufen", "Responses were possible until the end of Mar 7, 2027.", in German "Antworten waren bis einschließlich 07.03.2027 möglich.", as the whole paragraph, the acceptance in a paragraph of its own, the attendees and the button "I decline", in German "Ich sage ab", and no choice group

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Your response: No", in German "Deine Antwort: Nein", and offers no button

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

### Requirement: Saving a decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the button "I decline", in German "Ich sage ab", SHALL reveal the optional comment and "Save decline", in German "Absage speichern".

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "I decline", in German "Ich sage ab", enters the comment "Krank" and presses "Save decline", in German "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Confirmation of a late decline
- **WHEN** a member saves a decline after the deadline
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", and a list of the saved values, without the sentence on how long the response can change and without the button "Change response", in German "Antwort ändern"

#### Scenario: Decline without an earlier answer
- **WHEN** the deadline has passed and a member who never answered declines
- **THEN** Adunata stores the status declined

### Requirement: Last day to answer on the response page
While the link is open and the gathering has a deadline, the response page SHALL name the last day to answer in the member's language. The page SHALL take the date from the field `lastDayToAnswer` of the gathering on the page, which is null without a deadline.

#### Scenario: Page names the last day
- **WHEN** a member opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days before 8 March 2027
- **THEN** the page names 7 March 2027 as the last day to answer

#### Scenario: No deadline
- **WHEN** a member opens the link of a gathering without a deadline
- **THEN** the page names no last day to answer

### Requirement: Deadline on the page of the gathering
The page of a gathering with a deadline SHALL show organizers the last day to answer next to its days. Once the deadline has passed, by the field `deadlinePassed` of the server, the line SHALL say that responses closed after that day.

#### Scenario: Deadline ahead
- **WHEN** an organizer opens the page of a gathering whose deadline has not passed
- **THEN** the page names the last day to answer

#### Scenario: Deadline passed
- **WHEN** an organizer opens the page of a gathering whose deadline has passed
- **THEN** the page says that responses closed after the last day to answer

### Requirement: Remind action after the deadline
The overview SHALL hide the remind button once the server reports `deadlinePassed` for the gathering, in addition to the cases of "Remind action on the overview".

#### Scenario: Deadline has passed
- **WHEN** the server reports that the deadline of the gathering has passed and one invitation is pending with an active link
- **THEN** the overview shows no remind button

### Requirement: Car and free seats
A member who accepts or accepts tentatively SHALL state whether they arrive by car, arrive without a car or look for a ride. The API SHALL carry the answer in the field `car` as `drive`, `none` or `ride`, and as null without a statement. A member who arrives by car SHALL state how many seats are free, not counting the driver, as a whole number from 0 to 8. 0 SHALL still count as a car. Without a car and when looking for a ride the response SHALL hold no count.

#### Scenario: Car with free seats
- **WHEN** a member accepts and states a car with 3 free seats
- **THEN** Adunata stores `car` `drive` and `freeSeats` 3 for that response

#### Scenario: Full car
- **WHEN** a member accepts tentatively and states a car with 0 free seats
- **THEN** Adunata stores `car` `drive` and `freeSeats` 0

#### Scenario: No car
- **WHEN** a member accepts, states no car and sends `freeSeats` 2
- **THEN** Adunata stores `car` `none` and no count

#### Scenario: Looking for a ride
- **WHEN** a member accepts, chooses "Looking for a ride", in German "Suche Mitfahrgelegenheit", and sends `freeSeats` 2
- **THEN** Adunata stores `car` `ride` and no count

#### Scenario: Database refuses a ride with a car
- **WHEN** a statement sets `car` true and `needs_ride` true on a response directly in the database
- **THEN** the database refuses it

#### Scenario: Coming without an answer
- **WHEN** a member sends `{"status":"accepted","beds":"none"}` without `car`
- **THEN** Adunata answers 422 with `{"errors":[{"field":"car","code":"required"}]}` and the form marks the car question

#### Scenario: Unknown answer
- **WHEN** a member accepts with `car` `true` or `bus`
- **THEN** Adunata answers with a 4xx status and stores nothing

#### Scenario: Car without a count
- **WHEN** a member accepts with `car` `drive` and no `freeSeats`
- **THEN** Adunata answers 422 with the error `required` on the field `freeSeats`

#### Scenario: Count out of range
- **WHEN** a member accepts with `car` `drive` and `freeSeats` 9 or -1
- **THEN** Adunata answers 422 with the error `invalid` on the field `freeSeats` and stores nothing

#### Scenario: Three answers in the form
- **WHEN** a member chooses Ja in the response form
- **THEN** the car question offers "Yes, by car", in German "Ja, mit dem Auto", "No car", in German "Kein Auto", and "Looking for a ride", in German "Suche Mitfahrgelegenheit", and only "Yes, by car" shows the field for free seats

#### Scenario: Organizer states the car
- **WHEN** an organizer enters an acceptance with a car and 2 free seats for a member
- **THEN** Adunata stores the car and the 2 free seats for that response

#### Scenario: Organizer states a ride
- **WHEN** an organizer opens the form for a member's response
- **THEN** the car question offers the same three answers, and choosing "Looking for a ride" stores `car` `ride`

### Requirement: Responses stored before the third car answer
A response stored before the third answer existed SHALL keep its meaning: without a car it stays without a car and does not look for a ride.

#### Scenario: Response from before the change
- **WHEN** a member opens the link of an accepted response that has no statement about a car
- **THEN** none of the three choices of the car question is selected, and saving it as accepted without an answer fails with the error `required` on `car`

#### Scenario: Stored response without a car
- **WHEN** the migration runs on a database with an accepted response with `car` false
- **THEN** the API returns `car` `none` for it, and the overview names it "no car", in German "ohne Auto"

### Requirement: Order of the questions
A response form without a stored status SHALL open with no status chosen and SHALL show only the question for the status. Once a status is chosen, the form SHALL show the further questions. For declined it SHALL show only the comment. A form with a stored status SHALL open with every stored value chosen.

#### Scenario: First visit
- **WHEN** a member opens the personal link of a pending invitation
- **THEN** none of "Yes", "Maybe" and "No", in German "Ja", "Vielleicht" and "Nein", is chosen and the form shows neither the period, the beds, the car, the comment nor "Save response", in German "Antwort speichern"

#### Scenario: Accept
- **WHEN** the member then chooses Ja
- **THEN** the form shows the period, the beds, the car, the comment and "Save response", in German "Antwort speichern"

#### Scenario: Decline
- **WHEN** the member chooses Nein
- **THEN** the form shows only the comment and "Save response", in German "Antwort speichern"

### Requirement: Whole gathering or a period
The form SHALL ask "When are you there?", in German "Wann bist du da?", with the options "The whole time", in German "Die ganze Zeit", and "Only part of the time", in German "Nur zeitweise". For a gathering with times the second line of "The whole time" SHALL read as "The whole time of a gathering with times" says. "Only part of the time" SHALL have no second line.

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "The whole time", in German "Die ganze Zeit", and saves
- **THEN** the option reads "Friday to Sunday", in German "Freitag bis Sonntag", as its second line and Adunata stores no arrival and no departure

#### Scenario: Only the name of a period
- **WHEN** a member opens the form of a gathering of one day or of 3 days and accepts
- **THEN** the option for a period reads only "Only part of the time", in German "Nur zeitweise"

#### Scenario: Long gathering
- **WHEN** a gathering lasts from 5 to 18 July
- **THEN** the second line of "The whole time", in German "Die ganze Zeit", names "5 to July 18", in German "5. bis 18. Juli"

### Requirement: Fields of a period
"Only part of the time", in German "Nur zeitweise", SHALL show the labelled pairs "Arrival", in German "Anreise", and "Departure", in German "Abreise", each a date picker for the day and a field for the time, and a presence bar as preview. A calendar SHALL enable only the days of the gathering, and a native day field SHALL carry them as its limits. For a gathering with times the first values SHALL follow "Period starts with the times of the gathering".

#### Scenario: Defaults of a period
- **WHEN** a member of a gathering of 3 days chooses "Only part of the time", in German "Nur zeitweise", for the first time
- **THEN** arrival is the first day at 18:00 and departure the last day at 15:00

#### Scenario: Preview
- **WHEN** a member comes from the evening of the first day to the afternoon of the last day of a gathering of 3 days
- **THEN** the preview starts in the first third and ends in the last third, and a screen reader reads it as one image named with the period

#### Scenario: Groups
- **WHEN** a screen reader reaches the date picker for the day of departure
- **THEN** it reads the group "Departure", in German "Abreise", together with the field

### Requirement: Time fields of a one-day gathering
A gathering of one day SHALL show only the two time fields, labelled "Arrival", in German "Ankunft", and "Departure", in German "Abfahrt". For a gathering with times the first values SHALL follow "Period starts with the times of the gathering".

#### Scenario: One day
- **WHEN** a member of a gathering of one day chooses "Only part of the time", in German "Nur zeitweise"
- **THEN** the form shows no date picker, and the fields "Arrival", in German "Ankunft", and "Departure", in German "Abfahrt", hold 10:00 and 18:00 as defaults

### Requirement: Stored values the form keeps
Opening and saving a form SHALL not change a stored arrival or departure that the person did not touch, except one on another day than the only day of a gathering of one day. A response with only one stored end SHALL open with "Only part of the time", in German "Nur zeitweise", and the missing end SHALL stay unstated until the person changes it.

#### Scenario: Only an arrival
- **WHEN** a response holds an arrival and no departure and the member saves it without touching the departure
- **THEN** Adunata stores the same arrival and no departure

#### Scenario: Late arrival without a departure
- **WHEN** a response holds an arrival at 16:00 on the last day and no departure and the member saves it
- **THEN** the form reports no wrong order, because an unstated departure means the end of the gathering, and Adunata stores the response

### Requirement: Order of arrival and departure in the form
The form SHALL mark a departure at or before the arrival as invalid with an edge in the error colour and the message "Departure lies before arrival. Choose a later time or a later day.", in German "Die Abreise liegt vor der Anreise. Wähle eine spätere Uhrzeit oder einen späteren Tag.", below it, and hide the preview.

#### Scenario: Departure before arrival
- **WHEN** a member of a gathering of one day chooses arrival 18:00 and departure 15:00
- **THEN** the departure has an edge in the error colour, the field refers to the message "Departure lies before arrival. Choose a later time.", in German "Die Abfahrt liegt vor der Ankunft. Wähle eine spätere Uhrzeit.", which uses the labels of the one-day form, and the preview disappears

#### Scenario: Save with the wrong order
- **WHEN** the member presses "Save response", in German "Antwort speichern", while the departure is invalid
- **THEN** nothing is sent and the focus moves to the departure

### Requirement: Day of departure follows the arrival
A calendar for the departure SHALL disable the days before the day of arrival, and a native day field SHALL start its limits there. A change that moves the day of departure SHALL be announced.

#### Scenario: Day of arrival moves past the departure
- **WHEN** a member of a gathering from Friday to Sunday sets the arrival to Sunday while the departure is Saturday
- **THEN** the departure moves to Sunday and a screen reader announces "Departure set to Sun, March 14", in German "Abreise auf So., 14. März gesetzt"

### Requirement: Wording of the last day to answer
The response page SHALL name a last day as the last day included, with one wording on the whole page: "bis einschließlich" in the German interface. Without a deadline, the day before the first day SHALL serve as the last day to change a response.

#### Scenario: With a deadline
- **WHEN** a member opens the link of a gathering whose last day to answer is 25 February 2027
- **THEN** the page reads "Please answer by the end of Feb 25, 2027." and "You can change your response until the end of Feb 25, 2027.", in German "Bitte antworte bis einschließlich 25.02.2027." and "Du kannst deine Antwort bis einschließlich 25.02.2027 ändern.", and no German line reads "bis zum"

#### Scenario: Without a deadline
- **WHEN** a member opens the link of a gathering without a deadline whose first day is 12 March 2027
- **THEN** the page names no day to answer and states that the response can change until 11 March 2027 included

### Requirement: Closed link
A link that accepts no response SHALL show a heading for its state in the section below the gathering and, unless the gathering has ended, a sentence. Begun and ended SHALL each read their own heading and the member's own response, if one is stored.

#### Scenario: Ended
- **WHEN** a member who accepted without a car opens the link after the last day
- **THEN** the section reads "The gathering is over", in German "Das Treffen ist vorbei", and "Your response: Yes, without a car", in German "Deine Antwort: Ja, ohne Auto", and nothing else

#### Scenario: Ended without a response
- **WHEN** a member who never answered opens the link after the last day
- **THEN** the section reads only "The gathering is over", in German "Das Treffen ist vorbei"

#### Scenario: Begun
- **WHEN** a member opens the link on the first day
- **THEN** the section reads "The gathering has begun", in German "Das Treffen hat begonnen", and says to speak with the people who plan the gathering

### Requirement: Closed link of a cancelled gathering
Cancelled SHALL read "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", and name the browser tab "Cancelled: ", in German "Abgesagt: ", with the title.

#### Scenario: Cancelled
- **WHEN** a member opens the link of a cancelled gathering
- **THEN** the section reads "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", holds no empty paragraph and the browser tab starts with "Cancelled: ", in German "Abgesagt: "

### Requirement: Closed link of a taken out member
Taken out SHALL read "Nothing more to do for this gathering", in German "Für dieses Treffen ist nichts mehr zu tun", and "If you have questions, speak with the people who plan the gathering.", in German "Hast du Fragen, sprich mit den Leuten, die das Treffen planen.", without a response.

#### Scenario: Taken out
- **WHEN** a member who was taken off a gathering opens the old link
- **THEN** the section reads "Nothing more to do for this gathering" and "If you have questions, speak with the people who plan the gathering.", holds no response and the browser tab reads the title

### Requirement: Failed save
When saving a response fails, the form SHALL show an error alert in a live region that exists before the alert, and keep every entered value. A failed download of the calendar file SHALL show an error alert the same way.

#### Scenario: Server unreachable
- **WHEN** a member presses "Save response", in German "Antwort speichern", and the server does not answer
- **THEN** an error alert says that saving failed, a screen reader announces it, and every entry stays as it was

### Requirement: Form of organizers after saving
The page of an organizer for one invitation SHALL keep the form open after saving and show a success alert that names the member above the save button.

#### Scenario: Save on a member's behalf
- **WHEN** an organizer saves the response of Anna Bergmann
- **THEN** the form stays open with the saved values and a success alert reads "Response of Anna Bergmann saved.", in German "Antwort von Anna Bergmann gespeichert."

### Requirement: Stored values when the link opens again
Adunata SHALL show the stored values when the member opens the link again.

#### Scenario: Link opened again
- **WHEN** a member opens the link again after a response
- **THEN** Adunata shows the stored values

### Requirement: Totals of the overview
The overview SHALL open with a summary: the heading "N of M have answered", in German "N von M haben geantwortet", a tally bar of accepted, tentative and declined, the count per status, one sentence about beds and one about cars. A response without a statement about a car SHALL add to neither total of cars and free seats.

#### Scenario: Counts and totals
- **WHEN** an organizer opens the overview of a gathering with 5 accepted, 2 tentative, 2 declined and 5 pending invitations
- **THEN** the summary reads "9 of 14 have answered", in German "9 von 14 haben geantwortet", and "5 Accepted", in German "5 Zusagen", "2 Tentative", in German "2 Vorläufig", "2 Declined", in German "2 Absagen", and "5 Pending", in German "5 Offen"

#### Scenario: Response without a statement about a car
- **WHEN** a response has no statement about a car
- **THEN** it adds to neither total

### Requirement: Beds in the overview
The sentence about beds SHALL name people and beds, such as "3 people need 4 beds, one person offers 3.", in German "3 Personen brauchen 4 Betten, eine Person bietet 3." The number of people who need beds SHALL count the rows that state a need for beds, the same rows the filter "Needs beds", in German "Braucht Betten", shows.

#### Scenario: Same numbers for beds
- **WHEN** three members need 1, 1 and 2 beds and one member offers 3
- **THEN** the summary reads "3 people need 4 beds, one person offers 3. One bed is missing.", in German "3 Personen brauchen 4 Betten, eine Person bietet 3. Ein Bett fehlt.", the chip reads "Needs beds 3", in German "Braucht Betten 3", and the three rows read "needs one bed", in German "braucht ein Bett", "needs one bed", in German "braucht ein Bett", and "needs 2 beds", in German "braucht 2 Betten"

### Requirement: Missing beds in the overview
While fewer beds are offered than needed, the sentence about beds SHALL end with a button such as "One bed is missing.", in German "Ein Bett fehlt.", that looks like a link and sets the filter "Needs beds", in German "Braucht Betten".

#### Scenario: Missing bed sets the filter
- **WHEN** an organizer activates "One bed is missing.", in German "Ein Bett fehlt."
- **THEN** the filter "Needs beds", in German "Braucht Betten", is on, shown and focused, and the list shows only the three members who need beds

### Requirement: Failed invitation mail in the overview
The overview SHALL show an invitation whose mail failed for good and offer to resend it until the gathering has ended, also when the gathering is cancelled. The summary SHALL name the number of failed mails, such as "1 mail failed", in German "1 Mail gescheitert", with the sign of a warning.

#### Scenario: Invitation with a failed mail
- **WHEN** the mail of an invitation to a gathering that has not ended failed for good
- **THEN** the overview shows the invitation, offers to resend it and the summary reads "1 mail failed", in German "1 Mail gescheitert"

### Requirement: Confirmation before reminders are sent
A click on the remind button SHALL open a dialog that names the number of members, says that each of them receives a reminder by mail with a new link and that the old link stops working, and offers to confirm or to go back. Adunata SHALL send nothing before the organizer confirms.

#### Scenario: Dialog after the click
- **WHEN** an organizer clicks the remind button
- **THEN** a dialog opens that names the number of members, says that each of them receives a reminder by mail with a new link and that the old link stops working, and offers to confirm or to go back

#### Scenario: Nothing sent before confirmation
- **WHEN** the dialog is open and the organizer has not confirmed
- **THEN** Adunata sends nothing

#### Scenario: Two members

- **WHEN** the dialog opens for 2 members
- **THEN** it reads "2 members receive a reminder by mail with a new link. Their old link stops working.", in German "2 Mitglieder bekommen per Mail eine Erinnerung mit einem neuen Link. Ihr alter Link funktioniert dann nicht mehr."

### Requirement: Outcome of the remind action
After the server accepts, the dialog SHALL close, the overview SHALL reload and the page SHALL show the number of reminders sent. If the server refuses or fails, the dialog SHALL stay open and name the failure.

#### Scenario: Server accepts
- **WHEN** an organizer confirms and the server accepts one reminder
- **THEN** the dialog closes, the overview reloads and the page shows "One reminder sent.", in German "Eine Erinnerung gesendet."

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
For a gathering without times `DTSTART` SHALL be the first day and `DTEND` the day after the last day, both with `VALUE=DATE`.

#### Scenario: Start and end of the entry
- **WHEN** a member downloads the calendar file of a gathering without times
- **THEN** `DTSTART` is the first day and `DTEND` is the day after the last day

### Requirement: Status in the calendar file
`STATUS` SHALL be `CANCELLED` for a cancelled gathering, `TENTATIVE` for one that is not cancelled and whose days are marked, and `CONFIRMED` otherwise.

#### Scenario: Cancelled gathering
- **WHEN** a member downloads the file of a cancelled gathering
- **THEN** `STATUS` is `CANCELLED`

#### Scenario: Gathering that is not cancelled
- **WHEN** a member downloads the file of a gathering that is not cancelled and whose days are not marked
- **THEN** `STATUS` is `CONFIRMED`

#### Scenario: Marked days
- **WHEN** a member downloads the file of a gathering with marked days that is not cancelled
- **THEN** `STATUS` is `TENTATIVE`, and it is `CANCELLED` once the gathering is cancelled

#### Scenario: Only the places are marked
- **WHEN** a member downloads the file of a gathering with marked places and fixed days
- **THEN** `STATUS` is `CONFIRMED`

### Requirement: Properties left out of the calendar file
The calendar file SHALL hold no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL` or `VALARM`, and nothing of the member. The file of a gathering without times SHALL hold no `VTIMEZONE`.

#### Scenario: No excluded property
- **WHEN** a member downloads the calendar file of a gathering
- **THEN** the file holds no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL` or `VALARM` and nothing of the member

#### Scenario: Whole days need no time zone
- **WHEN** a member downloads the calendar file of a gathering without times
- **THEN** the file holds no `VTIMEZONE`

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
The states of the personal link SHALL take precedence in this order: cancelled, `takenOut`, ended, begun, `deadlinePassed`, open.

#### Scenario: Several states apply
- **WHEN** more than one state of the personal link applies
- **THEN** the state that comes first in the order cancelled, `takenOut`, ended, begun, `deadlinePassed`, open takes precedence

#### Scenario: Cancelled after taking out
- **WHEN** Clara was taken off a gathering that is cancelled afterwards and she opens her old link
- **THEN** the page reads "This gathering is cancelled"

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
A response stored before the form asked about a car SHALL have no statement about a car, and its form SHALL open with the question unanswered.

#### Scenario: Older response
- **WHEN** a member opens the form of a response stored before the form asked about a car
- **THEN** the response has no statement about a car and the form opens with the question unanswered

### Requirement: Head of the overview
The overview SHALL show on the page colour, in this order, the place in italics with month and year, or month and year before marked places, or only month and year in italics for a gathering without a place, the title as main heading with the action "Edit gathering", in German "Treffen bearbeiten", while the gathering is neither ended nor cancelled, the day strip, the line about the last day to answer and the description.

#### Scenario: Open gathering
- **WHEN** an organizer opens the overview of a gathering at Kloster Drübeck in March 2027
- **THEN** the page shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title as `h1`, then the day strip, and no section surrounds them

#### Scenario: Gathering without a place
- **WHEN** an organizer opens the overview of a gathering without a place in March 2027
- **THEN** the italic line above the title reads "March 2027", in German "März 2027", without a comma before it and without "Place to follow", in German "Ort folgt"

#### Scenario: Marked place
- **WHEN** an organizer opens the overview of a gathering at "Harz" in March 2027 with marked places
- **THEN** the italic line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"

### Requirement: Head of the overview of a cancelled gathering
The overview of a cancelled gathering SHALL show the day strip with a dashed edge and the line "Cancelled", in German "Abgesagt".

#### Scenario: Cancelled gathering
- **WHEN** an organizer opens the overview of a cancelled gathering
- **THEN** the day strip has a dashed edge and the page shows the line "Cancelled", in German "Abgesagt"

### Requirement: Head of an ended gathering
An ended gathering SHALL show the line "This gathering is over.", in German "Das Treffen ist vorbei."

#### Scenario: Ended gathering
- **WHEN** an organizer opens the overview of a gathering that has ended
- **THEN** the page shows "This gathering is over.", in German "Das Treffen ist vorbei.", and neither the action to edit nor the actions to invite, remind, resend and cancel

### Requirement: Search of the overview
The overview SHALL offer a search field that keeps the rows whose first or last name contains the term, ignoring case.

#### Scenario: Search by name
- **WHEN** an organizer types "berg" into the search
- **THEN** the list shows "Anna Bergmann" and no member whose name lacks "berg"

### Requirement: Filters of the overview
Next to the status chips the overview SHALL offer the chips "Needs beds N", in German "Braucht Betten N", and "Offers beds N", in German "Bietet Betten N", in the group "Beds", in German "Betten", and "With car N", in German "Mit Auto N", "Without car N", in German "Ohne Auto N", and "Needs a ride N", in German "Sucht Mitfahrt N", in the group "Car", in German "Auto", which switch on and off on their own. "Without car" SHALL keep only members without a car who do not look for a ride.

#### Scenario: Filter members who need a ride
- **WHEN** two members look for a ride, one has no car and one has a car, and an organizer turns on "Needs a ride", in German "Sucht Mitfahrt"
- **THEN** the chip reads "Needs a ride 2", "Without car" reads 1, and the list shows only the two members who look for a ride

#### Scenario: Ride and car together
- **WHEN** the organizer then also turns on "With car", in German "Mit Auto"
- **THEN** the list shows the two members who look for a ride and the member with a car

### Requirement: Combining the filters of the overview
Chips within one group SHALL add rows, and groups and the search SHALL narrow the rows.

#### Scenario: Two groups
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", and "Without car", in German "Ohne Auto"
- **THEN** the list shows only members who need beds and have no car

### Requirement: Further filters of the overview
In a container narrower than 44rem the groups "Sections", in German "Register", "Beds", in German "Betten", and "Car", in German "Auto", SHALL sit in a disclosure "More filters", in German "Weitere Filter", whose trigger is a button with the edge of a control and a chevron and names the active filters, such as "(1 active)", in German "(1 aktiv)". In a container of at least 44rem they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", in a container narrower than 44rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Section chip in a narrow page
- **WHEN** an organizer turns on "Alto" and "Needs beds", in German "Braucht Betten", in a container narrower than 44rem
- **THEN** the disclosure reads "More filters (2 active)", in German "Weitere Filter (2 aktiv)"

#### Scenario: Beside the sidebar
- **WHEN** an organizer opens the overview at 992 px
- **THEN** the groups stand open and the page shows no disclosure "More filters", in German "Weitere Filter"

### Requirement: View of the overview
The overview SHALL sort its rows by name or by arrival, with a select "Sort by", in German "Sortieren nach", whose options are "Name" and "Arrival", in German "Anreise". Sorting by arrival SHALL put members without an arrival last and break ties by name. When an organizer opens the gathering anew, sorting by name SHALL be chosen. A return as "Return to the overview" describes SHALL keep the choice. Inside a group the rows SHALL follow "Sort by".

#### Scenario: Sorted by arrival
- **WHEN** an organizer chooses "Arrival" in "Sort by" while one member has no arrival
- **THEN** the rows follow the arrival, members with the same arrival follow by name and the member without an arrival comes last

#### Scenario: Sorting of a gathering opened anew
- **WHEN** an organizer chooses "Arrival", in German "Anreise", in "Sort by", opens the gathering list and opens the gathering from there
- **THEN** "Sort by" shows "Name" and the rows follow the name

### Requirement: Grouping of the overview
The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. Until the organizer chooses, "Section" SHALL be chosen while a section exists and "Status" otherwise.

#### Scenario: Opened with sections
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto" while the ensemble has the section "Alto"
- **THEN** "Group by" shows "Section", in German "Register", a heading of level 2 reads "Alto (3)" above their rows and no heading names a status

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members while the ensemble has no section
- **THEN** "Group by" shows "Status" and a heading of level 2 reads "Accepted (5)", in German "Zugesagt (5)", above their rows

#### Scenario: Without groups
- **WHEN** the organizer chooses "Nothing", in German "Nichts", in "Group by"
- **THEN** the list shows every row in one list without headings

#### Scenario: First section appears without a choice
- **WHEN** the ensemble has no section, the organizer leaves "Group by" alone or closes its list with Escape, and the overview is fetched again after someone added the first section
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status

### Requirement: Chosen grouping of the overview
A choice in "Group by" SHALL hold while the page is open, also after a fetch, and after a return as "Return to the overview" describes. Beyond that Adunata SHALL not remember it. Picking the option already shown SHALL count too, except in a native select, which does not report it.

#### Scenario: Choice outlasts a fetch
- **WHEN** a section exists, the organizer chooses "Status" and the overview is fetched again, for example after a reminder
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Status chosen while already shown
- **WHEN** the ensemble has no section, an organizer with a mouse or a keyboard opens the list of "Group by" and picks "Status", which it already shows, and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status", offers "Section", in German "Register", and the rows are grouped by status

#### Scenario: Status chosen in a native select
- **WHEN** the ensemble has no section, an organizer on a device with a coarse primary pointer chooses "Nothing", in German "Nichts", and then "Status" in "Group by", and the overview is fetched again after someone added the first section
- **THEN** "Group by" still shows "Status" and the rows are grouped by status

#### Scenario: Choice ends with the visit
- **WHEN** a section exists, the organizer chooses "Status" and then reloads the page, or opens the gathering list and opens the gathering from there
- **THEN** "Group by" shows "Section", in German "Register", and the rows are grouped by section

### Requirement: Count of the overview list
Above the list the overview SHALL name, in a live region, how many rows it shows and which filters and search apply, chosen sections included. Without filter and search it SHALL read "14 invitations", in German "14 Einladungen". With them it SHALL read, for example, "3 of 14 invitations: Accepted, Needs beds, search “Ann”", in German "3 von 14 Einladungen: Zusagen, Braucht Betten, Suche „Ann“". Resetting the filters SHALL clear the chosen sections too.

#### Scenario: Filtered
- **WHEN** an organizer chooses "Accepted", in German "Zusagen", of 14 invitations with 5 accepted
- **THEN** the count reads "5 of 14 invitations: Accepted", in German "5 von 14 Einladungen: Zusagen"

#### Scenario: Filtered by section
- **WHEN** an organizer turns on "Alto" of 14 invitations with 3 members of "Alto"
- **THEN** the count reads "3 of 14 invitations: Alto", in German "3 von 14 Einladungen: Alto"

#### Scenario: Reset
- **WHEN** the organizer resets the filters after turning on "Alto"
- **THEN** no section chip is on and the count reads "14 invitations", in German "14 Einladungen"

### Requirement: Rows of the overview
In a wide container the rows SHALL show name, status, presence bar and details in columns. In a narrow container a row SHALL stack, with name and status on its first line. The labels of the days SHALL stand above the rows of each group that holds a presence bar, also in a wide container. The presence bar SHALL stay an image named by the period in words. A period that lies outside the days SHALL show the notice "outside the days", in German "außerhalb der Tage".

#### Scenario: Fourteen days
- **WHEN** an organizer opens the overview of a gathering of 14 days at 1280 px
- **THEN** the labels of the days stand above the rows of each group with presence bars and the page scrolls only vertically

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 %
- **THEN** the page scrolls only vertically and every status label and button is complete

### Requirement: Notice in a row of the overview
For a notified invitation whose mail failed or whose link is revoked, the row SHALL show the notice "mail failed", in German "Mail gescheitert", or "link revoked", in German "Link widerrufen", after the sign of a warning, with no alert box, and, as "Resend button in a row of the overview" says, the button "Send invitation", in German "Einladung senden", or "Send cancellation", in German "Absage senden". When the row lacks the space, the button SHALL move below the notice.

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "link revoked", in German "Link widerrufen", and the button "Send invitation", in German "Einladung senden"

### Requirement: No notice in a row that is not notified
A row that is not notified SHALL show neither "mail failed", in German "Mail gescheitert", nor "link revoked", in German "Link widerrufen".

#### Scenario: Not notified
- **WHEN** an invitation is not notified and the gathering is open
- **THEN** the row shows neither the sign of a warning nor "link revoked" nor "Send invitation"

### Requirement: Accessible name of the resend button
The accessible name of the button that resends a mail SHALL name the member, such as "Send invitation to Emil Petersen", in German "Einladung senden an Emil Petersen", or "Send cancellation to Emil Petersen", in German "Absage senden an Emil Petersen".

#### Scenario: Failed mail
- **WHEN** the invitation mail of Emil Petersen failed and the gathering is open
- **THEN** his row shows the sign of a warning and "mail failed", in German "Mail gescheitert", and a button with the accessible name "Send invitation to Emil Petersen", in German "Einladung senden an Emil Petersen"

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the notice "mail failed", in German "Mail gescheitert", and the button SHALL disappear until the overview has loaded again, also when the row leaves the list through a filter and returns. From then on the loaded row SHALL decide whether it shows the button. If the server refuses or fails, the button SHALL stay and the question SHALL stay open and name the failure. The row SHALL show no error alert.

#### Scenario: Resend accepted
- **WHEN** an organizer resends an invitation or a cancellation and the server accepts
- **THEN** the button disappears from that row and the page loads the overview again

#### Scenario: Overview does not load after a resend
- **WHEN** the server accepts a resend and the overview then fails to load because of the network
- **THEN** the row shows no button to resend until the overview has loaded again, also after a search that hid the row, and shows it then if the mail failed

#### Scenario: Action gone after a failure
- **WHEN** a resend of a cancellation to a member with a revoked link failed and the overview then loads with the mail waiting
- **THEN** the row shows "link revoked", in German "Link widerrufen", without the button and without an error alert behind the question

#### Scenario: Resend refused
- **WHEN** an organizer resends an invitation or a cancellation and the server refuses
- **THEN** the button stays, and the question stays open and shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button to resend

### Requirement: Gathering without invitations
An overview of an open gathering in no project without invitations SHALL show, instead of summary, search, filters and list, a section "Nobody invited yet", in German "Noch niemand eingeladen", that says each member receives a mail with a personal link and offers the link "Invite members", in German "Mitglieder einladen", in the primary look, which opens the choice of members. The overview SHALL offer no button that invites members directly.

#### Scenario: No invitations
- **WHEN** an organizer opens the overview of an open gathering in no project without invitations and 97 active members
- **THEN** the page shows "Nobody invited yet", in German "Noch niemand eingeladen", the link "Invite members" in the primary look, no button that invites members and no summary

### Requirement: Link to invite more members
An open gathering in no project with invitations SHALL offer the link "Invite more members", in German "Weitere Mitglieder einladen", in the look `outline`, as long as an active member is not invited, and otherwise "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link. A cancelled or ended gathering and a gathering in a project SHALL offer no link to invite.

#### Scenario: Some invitations
- **WHEN** an organizer opens the overview of an open gathering in no project to which 2 of 3 active members are invited
- **THEN** the section "Invitations" shows the link "Invite more members" in the look `outline`

#### Scenario: Everyone invited
- **WHEN** an organizer opens the overview of an open gathering in no project to which every active member is invited
- **THEN** the section "Invitations" shows "Every active member is invited." and no link to the choice

#### Scenario: Gathering in a project
- **WHEN** an organizer opens the overview of an open gathering in a project
- **THEN** the page shows no link "Invite members" and no link "Invite more members"

### Requirement: Failures on the overview
A failure to resend, remind, invite or cancel SHALL show as an alert of the kind error.

#### Scenario: Invite fails
- **WHEN** an organizer presses "Send {count} invitations" in the step "Check" and the server fails
- **THEN** an error alert above the buttons names the failure and the ticks stay

#### Scenario: Cancel fails
- **WHEN** an organizer confirms the cancellation and the server fails
- **THEN** the confirmation stays and an error alert names the failure

### Requirement: Invitation buttons of the overview at enlarged text
The link "Invite more members", in German "Weitere Mitglieder einladen", and the link "Download CSV", in German "CSV herunterladen", of the overview SHALL wrap their label within the page when the text is enlarged, keep the size of the text and stay at least 44 px high.

#### Scenario: German at 390 px and 200 %
- **WHEN** an organizer with the client in German opens the overview of a gathering with invitations at 390 px with the text enlarged to 200 % while at least one active member is not invited
- **THEN** the link "Invite more members", in German "Weitere Mitglieder einladen", and the link "Download CSV", in German "CSV herunterladen", show their whole label inside the page, each is at least 44 px high and the page scrolls only vertically

### Requirement: Sections in the overview data
The overview of a gathering for organizers SHALL carry, for each row, the section of the member, or none, and the sections of the ensemble in their order. The response page, the personal link and the list of attendees SHALL carry no section.

#### Scenario: Organizer reads the overview
- **WHEN** an organizer requests the overview of a gathering that invited Clara of the section "Alto" and Ben without a section
- **THEN** the row of Clara names the section "Alto", the row of Ben names none and the overview lists every section in the order of the sections

#### Scenario: Member opens the personal link
- **WHEN** Clara of the section "Alto" opens her personal link and the list of attendees
- **THEN** neither response holds a section

### Requirement: Section filters of the overview
While at least one section exists, the further filters of the overview SHALL offer the group "Sections", in German "Register", with one chip per section in the order of the sections. Each chip SHALL name the section and the number of its invited members, such as "Alto 3", where the name is the one the organizers gave the section. While an invited member has no section, the chip "No section N", in German "Ohne Register N", SHALL follow last. The chips SHALL switch on and off on their own.

#### Scenario: Chips wrap
- **WHEN** the chips of the group "Sections", in German "Register", wrap onto more than one line
- **THEN** the label of the group stays beside their first line

#### Scenario: Chips of the sections
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the group "Sections", in German "Register", shows "Alto 3", "Bass 2", "Tenor 0" and "No section 1", in German "Ohne Register 1", in this order

#### Scenario: Filter by section
- **WHEN** the organizer turns on "Alto" and "Pending", in German "Offen"
- **THEN** the list shows only the pending members of "Alto"

#### Scenario: Two sections
- **WHEN** the organizer turns on "Alto" and "Bass"
- **THEN** the list shows the members of both sections

#### Scenario: Every invited member has a section
- **WHEN** an organizer opens the overview of a gathering whose invited members all have a section
- **THEN** the group shows no chip "No section", in German "Ohne Register"

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** the filters show no group "Sections", in German "Register", and no row shows a section

### Requirement: Section of a row in the overview
A row of the overview SHALL show the section of its member. In a wide container the section SHALL stand in a column between name and status. In a narrow container it SHALL stand on a line of its own below name and status. A member without a section SHALL show nothing there. While no section exists or while the rows are grouped by section, the rows SHALL have no such column or line.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px, chooses "Status" in "Group by" and Clara belongs to "Alto"
- **THEN** her row shows "Alto" between her name and her status

#### Scenario: Narrow container with 13 sections
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 % and chooses "Status" in "Group by" while the ensemble has 13 sections, and again with 4 sections
- **THEN** every row shows the section of its member, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** "Section" is chosen in "Group by" and Clara belongs to "Alto"
- **THEN** her row under the heading "Alto (3)" shows no section

#### Scenario: Controls at enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 %
- **THEN** "Sort by" and "Group by" are complete and the page scrolls only vertically

### Requirement: Staffing block of the overview
While at least one section exists, the overview SHALL show the section "Staffing", in German "Besetzung", between the summary and the search field. The block SHALL have one row per section in the order of the sections. While an invited member has no section, a last row "No section", in German "Ohne Register", SHALL follow. While no section exists, the overview SHALL show no block.

#### Scenario: Rows in order
- **WHEN** an organizer opens the overview of a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the block "Staffing", in German "Besetzung", stands between the summary and the search field and shows the rows "Alto", "Bass", "Tenor" and "No section", in German "Ohne Register", in this order

#### Scenario: Every invited member has a section
- **WHEN** every invited member of the gathering has a section
- **THEN** the block shows no row "No section", in German "Ohne Register"

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** the page shows no block "Staffing", in German "Besetzung"

### Requirement: Legend of the staffing block
Below its heading the staffing block SHALL show a legend of the four boxes with the words "Accepted", in German "Zugesagt", "Tentative", in German "Vorläufig", "Declined", in German "Abgesagt", and "Pending", in German "Offen". No line SHALL explain the boxes. Screen readers SHALL skip the legend.

#### Scenario: Open block
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has sections
- **THEN** the legend follows directly below the heading "Staffing", in German "Besetzung", and the rows follow below the legend

#### Scenario: Legend
- **WHEN** a screen reader reads the block
- **THEN** it skips the legend, because the legend carries `aria-hidden="true"`

### Requirement: Boxes of a staffing row
A row of the staffing block SHALL show one box for each invited member of its section, in groups of five, in the order accepted, tentative, declined and pending. An accepted box SHALL be filled with the primary colour, a tentative box hatched diagonally, a declined box striped vertically like the declined segment of the tally bar and a pending box empty with the edge of a control.

#### Scenario: Order and groups
- **WHEN** a section has 3 accepted, 2 tentative, 2 declined and 5 pending invited members
- **THEN** its row shows 12 boxes, 3 filled, 2 hatched, 2 striped and 5 empty, in groups of five, five and two

#### Scenario: Sections compare by size
- **WHEN** a section has 10 invited members and another has 1, all accepted
- **THEN** the first row shows 10 boxes and the second 1 box of the same size

#### Scenario: Large section
- **WHEN** a section has 30 invited members and an organizer opens the overview at 390 px
- **THEN** the row shows 30 boxes in 6 groups and the page scrolls only vertically

### Requirement: Size and contrast of staffing boxes
A box of the staffing block SHALL be 0.625rem wide in a container narrower than 44rem and 0.75rem wide in a wider one. Screen readers SHALL skip the boxes. Each box SHALL reach a contrast of at least 3:1 against the surface behind it in both colour schemes, and in forced colours the boxes SHALL use `CanvasText` and keep their shapes.

#### Scenario: Contrast
- **WHEN** the end-to-end test of contrast measures the boxes of each status in light and dark
- **THEN** each box reaches at least 3:1 against the surface behind it

### Requirement: Sentence of a staffing row
Each row of the staffing block SHALL carry a sentence that names its counts and is the same at every width, such as "3 of 12 accepted, 2 tentative, 2 declined, 5 pending", in German "3 von 12 zugesagt, 2 vorläufig, 2 abgesagt, 5 offen". A part with zero members SHALL be left out, except the first. A section without an invited member SHALL read "nobody invited", in German "niemand eingeladen", and show no box.

#### Scenario: Every part
- **WHEN** a section has 3 accepted, 2 tentative, 2 declined and 5 pending invited members
- **THEN** its sentence reads "3 of 12 accepted, 2 tentative, 2 declined, 5 pending", in German "3 von 12 zugesagt, 2 vorläufig, 2 abgesagt, 5 offen"

#### Scenario: Parts with zero
- **WHEN** a section has 0 accepted, 0 tentative, 1 declined and 3 pending invited members
- **THEN** its sentence reads "0 of 4 accepted, 1 declined, 3 pending", in German "0 von 4 zugesagt, 1 abgesagt, 3 offen"

#### Scenario: Nobody invited
- **WHEN** a section has no invited member
- **THEN** its row reads "nobody invited", in German "niemand eingeladen", and shows no box

### Requirement: Counts of a staffing row match the chips
The counts of a section in the staffing block SHALL equal the number on its chip in the filter group "Sections", in German "Register".

#### Scenario: Same numbers as the chip
- **WHEN** the chip of "Alto" reads "Alto 12"
- **THEN** the sentence of the row "Alto" names 12 as the total

### Requirement: Filtering by the name of a staffing row
The name of a section in the staffing block SHALL be a button that switches the filter of that section on and off and leaves every other filter and the search as they are. While the filter of the section is on, the button SHALL show a check mark that screen readers skip and SHALL report that it is pressed. Its accessible name SHALL be the name of the section followed by "filter list", such as "Alto, filter list", in German "Alt, Liste filtern".

#### Scenario: Name switches the filter on
- **WHEN** an organizer presses the name "Alto" in the block of 14 invitations with 3 members of "Alto"
- **THEN** the chip "Alto 3" is on, the button reports that it is pressed and shows a check mark, the focus stands on the count, which reads "3 of 14 invitations: Alto", in German "3 von 14 Einladungen: Alto", and the count is in view

#### Scenario: Name switches the filter off
- **WHEN** the organizer presses the name "Alto" again
- **THEN** the chip "Alto" is off and the button reports that it is not pressed

### Requirement: Filtering by the pending members of a staffing row
The pending part of the sentence of a staffing row SHALL be a button while the section has a pending member, with the accessible name such as "5 pending, Alto, filter list", in German "5 offen, Alt, Liste filtern". It SHALL set the section filter to this section alone and the status filter to "Pending", in German "Offen", and leave the search and the other filter groups as they are.

#### Scenario: Pending members of a section
- **WHEN** "Bass" is on, the search holds "an", and the organizer presses "5 pending", in German "5 offen", in the row "Alto"
- **THEN** only the chip "Alto" of the group "Sections", in German "Register", is on, the status chip "Pending", in German "Offen", is chosen, the search still holds "an" and the focus stands on the count

#### Scenario: No pending member
- **WHEN** a section has no pending member
- **THEN** its sentence holds no button for pending members

### Requirement: Focus after filtering from the staffing block
After either button of the staffing block the focus SHALL move to the count above the list and the list SHALL scroll into view. The row "No section", in German "Ohne Register", SHALL act on the chip "No section" in the same way as the row of a section acts on its chip.

#### Scenario: Focus on the count
- **WHEN** an organizer presses the name "Alto" or the pending part of its row
- **THEN** the focus stands on the count above the list and the count is in view

### Requirement: Layout of the staffing block
In a container narrower than 44rem, name and sentence of a row SHALL share a line when both fit, otherwise the sentence SHALL move below the name, and the boxes SHALL stand below them over the whole width. In a container of at least 44rem, name, sentence and boxes SHALL stand in three columns. The name of a section SHALL break inside a word only where the word is wider than the room for the name.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px
- **THEN** each row shows name, sentence and boxes side by side in three columns

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 % while the ensemble has 13 sections whose names consist of words that each fit on a line of their own, and again with 4 such sections
- **THEN** no section name breaks inside a word and the page scrolls only vertically

### Requirement: Folding the staffing block
In a container narrower than 44rem the staffing block SHALL fold. Its heading SHALL then be a disclosure whose trigger is a button with the edge of a control and a chevron and, while folded, name the number of sections next to the heading, such as "13 sections", in German "13 Register", where the row "No section" does not count. Without a remembered choice it SHALL open unfolded with up to 6 sections and folded with more.

#### Scenario: Many sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the block is folded and its heading reads "Staffing", in German "Besetzung", with "13 sections", in German "13 Register"

#### Scenario: Few sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 4 sections and a member has no section
- **THEN** the block is unfolded

### Requirement: Staffing block in a wide container
In a container of at least 44rem the staffing block SHALL always stand open without a control that folds it. The width of the container SHALL count with padding and edges of its card. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has 13 sections
- **THEN** the block is open and has no control that folds it

#### Scenario: Width changes
- **WHEN** the block is folded at 390 px and the window widens to 1280 px
- **THEN** the block stands open without a control that folds it

#### Scenario: Beside the sidebar
- **WHEN** an organizer opens the overview at 992 px while the ensemble has 13 sections
- **THEN** the block is open in three columns and has no control that folds it

### Requirement: Remembered fold of the staffing block
The device SHALL remember whether an organizer folded or unfolded the staffing block. The remembered choice SHALL hold for every gathering and SHALL win over the rule of 6 sections. Only a press on the heading SHALL store a choice, and opening the page SHALL store nothing.

#### Scenario: Unfolded once
- **WHEN** an organizer unfolds the block of a gathering at 390 px while the ensemble has 13 sections, then opens the overview of another gathering
- **THEN** the block of the other gathering opens unfolded

#### Scenario: Opening stores nothing
- **WHEN** an organizer opens the overview at 390 px without pressing the heading
- **THEN** the device holds no stored choice for the block

### Requirement: Groups of sections in the overview
While "Section" is chosen in "Group by", the overview SHALL group the shown rows under `h2` headings such as "Alto (3)" in the order of the sections, with the name the organizers gave each section, and the group "No section (1)", in German "Ohne Register (1)", last. A heading SHALL count the rows shown under it. A section without a shown row SHALL get no heading.

#### Scenario: Grouped by section
- **WHEN** an organizer chooses "Section" for a gathering that invited 3 members of "Alto", 2 of "Bass" and 1 without a section, with the sections in the order "Alto", "Bass", "Tenor"
- **THEN** the headings read "Alto (3)", "Bass (2)" and "No section (1)", in German "Ohne Register (1)", in this order, and no heading names "Tenor"

#### Scenario: Same number as the chip
- **WHEN** no search and no filter applies while the rows are grouped by section
- **THEN** each heading shows the number of the chip of its section in the group "Sections", in German "Register"

#### Scenario: Filtered while grouped
- **WHEN** the organizer turns on "Accepted", in German "Zusagen", while 2 of the 3 members of "Alto" accepted
- **THEN** the heading reads "Alto (2)"

### Requirement: Notify action on the overview
While an active member at a gathering is not notified yet and the gathering is neither cancelled nor ended, the summary of the overview SHALL offer next to the remind button "Notify line-up ({count})", in German "Mitwirkende benachrichtigen ({count})", with the variant `primary`, where `{count}` counts these members and is part of the accessible name. It SHALL be the one `primary` action of the overview.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering at which four active members and one inactive member are not notified yet
- **THEN** the summary shows the button "Notify line-up (4)", in German "Mitwirkende benachrichtigen (4)", with the variant `primary`

#### Scenario: One member
- **WHEN** one active member at an open gathering is not notified yet
- **THEN** the summary shows "Notify line-up (1)"

#### Scenario: Everyone notified
- **WHEN** every active member at a gathering is notified
- **THEN** the overview shows no button to notify

#### Scenario: Closed gathering
- **WHEN** a gathering with members who are not notified yet is cancelled or has ended
- **THEN** the overview shows no button to notify

### Requirement: Dialog of "Notify line-up" on the overview
The button SHALL open a shadcn `Dialog` with the title "Notify the line-up?", in German "Mitwirkende benachrichtigen?", the text "4 members of the line-up receive the invitation to {title} by mail.", in German "4 Mitwirkende bekommen die Einladung zum Treffen {title} per Mail.", and below it the names as text, joined as places are joined. It SHALL offer "Notify", in German "Benachrichtigen", and "Back", in German "Zurück".

#### Scenario: Dialog with four names
- **WHEN** an organizer chooses "Notify line-up (4)" on the overview of "Probe"
- **THEN** a dialog opens with "Notify the line-up?", "4 members of the line-up receive the invitation to Probe by mail.", the four names joined with "and", "Notify" and "Back", and no mail is queued

### Requirement: Many names in the dialog of "Notify line-up" on the overview
With more than twelve names the names in the dialog SHALL stand behind "Show names", in German "Namen zeigen".

#### Scenario: Many names
- **WHEN** an organizer opens the dialog for 13 members
- **THEN** the names stand behind "Show names", and choosing it shows all 13

### Requirement: Focus in the dialog of "Notify line-up" on the overview
On opening this dialog the focus SHALL lie on "Back", so that Enter sends nothing. The dialog SHALL trap Tab, close with Escape while no send runs and return the focus to its trigger. Nothing SHALL be sent before "Notify".

#### Scenario: Focus on opening
- **WHEN** an organizer opens the dialog
- **THEN** the focus lies on "Back"

#### Scenario: Enter on opening sends nothing
- **WHEN** an organizer opens the dialog and presses Enter
- **THEN** the dialog closes and no mail is queued

#### Scenario: Escape
- **WHEN** an organizer opens the dialog and presses Escape
- **THEN** the dialog closes, the focus is on "Notify line-up (4)" and no mail is queued

### Requirement: Outcome of "Notify line-up" on the overview
After the server accepts, the dialog SHALL close, the overview SHALL reload and the success alert "4 members of the line-up notified.", in German "4 Mitwirkende benachrichtigt.", or "One member of the line-up notified.", in German "Ein Mitwirkender benachrichtigt.", SHALL stand in the summary and take the focus. When the server reports a count of 0, the alert SHALL read "Nobody left to notify.", in German "Niemand mehr zu benachrichtigen."

#### Scenario: Server accepts
- **WHEN** an organizer confirms with "Notify" and the server reports a count of 4
- **THEN** the dialog closes, the rows no longer read "not notified yet", the button to notify is gone and the focus is on "4 members of the line-up notified."

### Requirement: Failed "Notify line-up" on the overview
When the server refuses or fails, the dialog of "Notify line-up" SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside it, and nothing SHALL be sent.

#### Scenario: Server refuses
- **WHEN** an organizer confirms with "Notify" and the server answers with status 422 and the code `cancelled`
- **THEN** the dialog stays open and shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Server fails
- **WHEN** an organizer confirms with "Notify" and the server answers with status 500
- **THEN** the dialog stays open and shows "This did not work. If it happens again, tell the operator the error {id}."

### Requirement: Row that is not notified
A row of an invitation that is not notified SHALL show its status, "Pending", in German "Offen", while nobody answered, and below it, muted, "not notified yet", in German "noch nicht benachrichtigt", without a sign and without colour. It SHALL show neither "link revoked" nor "Send invitation".

#### Scenario: Row of a member from the line-up
- **WHEN** an organizer opens the overview of a gathering at which a member stands who is not notified yet
- **THEN** the row of the member shows "Pending" and "not notified yet" and no sign of a warning, "link revoked" or "Send invitation"

#### Scenario: Answered by an organizer before the mail
- **WHEN** an organizer saved an acceptance for an active member who is not notified yet and opens the overview
- **THEN** the row shows "Accepted" and below it "not notified yet", and the button to notify counts the member

### Requirement: Inactive member in the overview of a gathering in a project
For a gathering in a project the row of an inactive member SHALL show "Inactive", in German "Inaktiv", as the member list does.

#### Scenario: Inactive row
- **WHEN** an organizer opens the overview of a gathering in a project at which the inactive member Ben stands
- **THEN** the row of Ben shows "Inactive"

### Requirement: Section "At this gathering"
For a gathering in a project the section "Invitations" SHALL be named "At this gathering", in German "An diesem Treffen", SHALL offer no action to invite and SHALL keep "Cancel gathering". While the gathering is neither cancelled nor ended it SHALL offer "Set line-up", in German "Mitwirkende festlegen", with the variant `outline`, as its first action above "Cancel gathering", as a link in the look of a button that opens the page "Set line-up" of the project with the overview as its origin.

#### Scenario: Gathering in one project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium with members at it
- **THEN** the section reads "At this gathering", shows no link to invite, shows "Set line-up" above "Cancel gathering", and "Set line-up" opens "Line-up of Weihnachtsoratorium" with the sentence about the whole project

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section shows no "Set line-up"

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the overview of an open gathering in no project with invitations
- **THEN** the section reads "Invitations" and offers the link to invite as before

### Requirement: Set line-up in two projects
For a gathering in two projects the section SHALL show one link per project in place of "Set line-up", each reading "Set line-up of {name}", in German "Mitwirkende im Projekt {name} festlegen", and opening the page "Set line-up" of that project. In a wide container the links SHALL stand side by side, in a narrow one below each other. A name of 100 characters SHALL break inside its link.

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion
- **THEN** the section shows "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion", and each opens the page "Set line-up" of its project

#### Scenario: Long name at enlarged text
- **WHEN** one of the projects has a name of 100 characters without spaces and the overview is shown at 390 px with text at 200 %
- **THEN** the whole link text is visible inside the page and the page scrolls only vertically

### Requirement: Gathering in a project without members
An open gathering in a project without invitations SHALL show, in place of the summary and the list, the section "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", with "Whoever is in the line-up of {name} stands here.", in German "Wer im Projekt {name} mitwirkt, steht hier.", the link "To the project", in German "Zum Projekt", in the look of a `primary` button, and "Set line-up" with the variant `outline`.

#### Scenario: One project
- **WHEN** an organizer opens the overview of an open gathering in the project Weihnachtsoratorium without invitations
- **THEN** the page shows "Nobody at this gathering yet", "Whoever is in the line-up of Weihnachtsoratorium stands here.", "To the project", which opens the page of the project, and "Set line-up", and no summary

### Requirement: Arrangement of the actions of a gathering without members
The actions of the section "Nobody at this gathering yet" SHALL stand side by side in a wide container and below each other in a narrow one.

#### Scenario: Narrow container

- **WHEN** an organizer opens the overview of an open gathering in a project without invitations in a narrow container
- **THEN** "Set line-up" stands below "To the project"

### Requirement: Gathering in two projects without members
For an open gathering in two projects without any invitation `{name}` in the sentence of "Nobody at this gathering yet" SHALL join both names as places are joined, in German after "in den Projekten", each project SHALL get a link of its own in place of "To the project" that reads its name, and "Set line-up" SHALL split into one link per project, as in "Set line-up in two projects".

#### Scenario: Two projects
- **WHEN** an organizer opens the overview of an open gathering in the projects Weihnachtsoratorium and Passion without invitations
- **THEN** the page reads "Whoever is in the line-up of Weihnachtsoratorium and Passion stands here.", in German "Wer in den Projekten Weihnachtsoratorium und Passion mitwirkt, steht hier.", and shows the links "Weihnachtsoratorium", "Passion", "Set line-up of Weihnachtsoratorium" and "Set line-up of Passion"

### Requirement: Page of an invitation that is not notified
For an invitation that is not notified the section "Personal link" on the page of one invitation SHALL show "not notified yet", in German "noch nicht benachrichtigt", in place of the state of the link and SHALL show no "Revoke link". "Send invitation", in German "Einladung senden", there SHALL ask as "Question before an invitation to one member" says, send the invitation mail and make the member notified. The response form SHALL work as for any invitation.

#### Scenario: State of the link
- **WHEN** an organizer opens the page of an invitation that is not notified
- **THEN** the section "Personal link" reads "not notified yet", offers "Send invitation" and no "Revoke link"

#### Scenario: Resend from the page
- **WHEN** the organizer chooses "Send invitation" there and confirms
- **THEN** the invitation mail is queued and the section shows the state of an active link

#### Scenario: Answer for the member
- **WHEN** the organizer saves an acceptance in the response form of that page
- **THEN** the acceptance is stored and the section still reads "not notified yet"

### Requirement: Taking a member off one gathering
An organizer SHALL take a member off one gathering in a project when a line-up of a project of the gathering holds the member. The member SHALL be taken out at that gathering, whatever project the member stands there through, and SHALL stay in the line-up and at every other gathering. The response there SHALL be deleted, a mail about the invitation that waits in the outbox SHALL be dropped and no mail SHALL go out.

#### Scenario: Take off one gathering
- **WHEN** Clara of the line-up of Weihnachtsoratorium accepted the gatherings "Stimmprobe" and "Probe" and an organizer takes her off "Stimmprobe"
- **THEN** Clara is taken out at "Stimmprobe" without a response, still in the line-up, still at "Probe" with her acceptance, and the outbox of mails holds no new mail

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in Weihnachtsoratorium and Passion, Clara is in both line-ups, and an organizer takes her off the gathering
- **THEN** Clara is taken out at the gathering and still in both line-ups

#### Scenario: Member outside every line-up of the gathering
- **WHEN** an organizer asks to take off a member whom no line-up of a project of the gathering holds
- **THEN** Adunata changes nothing

### Requirement: Taken out stays taken out
A member taken out at a gathering SHALL stay taken out there through every later save of the gathering, change of a line-up and activation of the member, until an organizer takes the member back, except that a member taken out by leaving a line-up SHALL stand again once a line-up of a project of the gathering places the member, as "Invitations for a member who joins the line-up" of `projects` describes.

#### Scenario: Later changes do not place the member again
- **WHEN** an organizer took Clara off "Stimmprobe", then adds Ben to the line-up, saves "Stimmprobe" and deactivates and activates Clara
- **THEN** Clara is still taken out at "Stimmprobe"

### Requirement: Taking a member back
Taking back a member who is taken out at a gathering that is neither cancelled nor ended and whom a line-up of a project of the gathering holds SHALL make the member stand there again, not notified yet, without a response and without a link. The next notification SHALL give the member a new link. Taking back SHALL send no mail.

#### Scenario: Take back
- **WHEN** an organizer takes back Clara, who was taken off "Stimmprobe" after she had been notified
- **THEN** Clara stands at "Stimmprobe", pending and not notified yet, her old link opens the page of an invalid link and the outbox of mails holds no new mail

#### Scenario: Page of the invitation after taking back
- **WHEN** an organizer opens the page of Clara's invitation at "Stimmprobe" after taking her back
- **THEN** the section "Personal link" reads "not notified yet" without the state of her earlier mail

#### Scenario: Notify after taking back
- **WHEN** an organizer then notifies the members of "Stimmprobe"
- **THEN** Clara receives the invitation mail with a new link

### Requirement: Plain invitation of a taken out member
A gathering that no longer lies in a project SHALL offer a member taken out there to its plain invitation as a member who is not invited. Inviting the member SHALL make the member stand there again with a new link and queue the invitation mail.

#### Scenario: Gathering left its project
- **WHEN** Clara was taken off "Stimmprobe", the project of "Stimmprobe" was deleted afterwards and an organizer invites Clara through the choice of members
- **THEN** Clara stands at "Stimmprobe", notified with a new link, the invitation mail to her is queued and the count of invited members includes her

### Requirement: Routes of the line-up at a gathering
Every route that reads the line-up at a gathering, takes members off it or takes them back SHALL need an organizer session and SHALL answer with status 401 without one. For an unknown gathering it SHALL answer with status 404. An invitation named both to take off and to take back SHALL stay as it is, while the other invitations of the request change.

#### Scenario: Invitation in both lists
- **WHEN** an organizer takes off Clara and Ben and takes back Ben in one request
- **THEN** Clara is taken out, Ben stays as he was and his response stays

#### Scenario: No organizer session
- **WHEN** a request to read, take off or take back at a gathering comes without a valid organizer session
- **THEN** Adunata answers with status 401 and changes nothing

#### Scenario: Unknown gathering
- **WHEN** an organizer takes a member off a gathering id that no gathering has
- **THEN** Adunata answers with status 404

### Requirement: Line-up routes at a closed gathering
Taking off or back at a cancelled or ended gathering SHALL answer with status 422 and the code `cancelled` or `ended` at the field `gathering` and change nothing.

#### Scenario: Ended gathering
- **WHEN** an organizer takes a member off a gathering that has ended
- **THEN** Adunata answers with status 422 and the code `ended` at the field `gathering`, and the member and the response stay

### Requirement: Taken out member counts nowhere
A member taken out at a gathering SHALL not stand there.

#### Scenario: Counts of the gathering list
- **WHEN** a gathering has three accepted members and an organizer takes one of them off it
- **THEN** the gathering list and the page of the project count two accepted members for it

### Requirement: Taken out member left out of counts
Wherever a requirement speaks of the invitations of a gathering, its invited members or the members at it, the taken out member SHALL be left out. That covers the counts of the gathering list and of the page of a project, the counts behind each name in the section "Line-up" of a project, the rows, totals, filters, count and staffing block of the overview, the CSV file, the attendees and counts of the response page, "Notify line-up", the reminder and the mail and question of a cancellation.

#### Scenario: Overview and CSV file
- **WHEN** an organizer opens the overview of a gathering at which Clara is taken out and downloads its CSV file
- **THEN** neither the rows, the totals, the filters and the staffing block nor the CSV file hold Clara

#### Scenario: Response page of others
- **WHEN** Clara accepted a gathering, an organizer takes her off it and Ben opens his personal link to that gathering
- **THEN** the attendees on Ben's page do not hold Clara and its counts do not count her

#### Scenario: Notify, remind and cancel
- **WHEN** an organizer notifies the members of a gathering at which Clara is taken out while not notified, reminds its pending members while Ben is taken out while pending, and then cancels it
- **THEN** neither Clara nor Ben receives a mail

### Requirement: Taken out invitation for organizers
For an invitation that is taken out, the routes that save a response on the member's behalf, resend and revoke SHALL answer with status 404 and change nothing. The page of one invitation for it SHALL be the page for a missing record, as `user-interface` describes it.

#### Scenario: Save a response on the member's behalf
- **WHEN** an organizer saves a response for an invitation that is taken out
- **THEN** Adunata answers with status 404 and stores nothing

#### Scenario: Resend
- **WHEN** an organizer resends an invitation that is taken out
- **THEN** Adunata answers with status 404, the old link stays as it was and the outbox of mails holds no new mail

#### Scenario: Revoke
- **WHEN** an organizer revokes an invitation that is taken out
- **THEN** Adunata answers with status 404 and the old link still opens the page of a taken out link

#### Scenario: Page of the invitation
- **WHEN** an organizer opens the page of an invitation that is taken out
- **THEN** the page reads "Perhaps the member no longer stands at this gathering.", in German "Vielleicht steht das Mitglied nicht mehr an diesem Treffen.", with the link "To the gathering", in German "Zum Treffen"

### Requirement: Link of a taken out member
The old personal link of a member taken out at a gathering, whether taken off it or out of the line-up, SHALL still open its page in the state `takenOut`. It SHALL refuse a response with status 422 and the code `takenOut` at the field `gathering` and store nothing, and it SHALL refuse the calendar file with status 404. A link that never existed SHALL stay the page of an invalid link.

#### Scenario: Response refused
- **WHEN** Clara was taken off a gathering and sends a response through her old link
- **THEN** Adunata answers with status 422 and the code `takenOut` at the field `gathering` and stores nothing

#### Scenario: Calendar file refused
- **WHEN** Clara, taken out of the line-up after accepting, asks for the calendar file through her old link
- **THEN** Adunata answers with status 404

#### Scenario: Unknown link
- **WHEN** a member opens a link whose secret no invitation has
- **THEN** the page reads "This link is not valid"

### Requirement: Response through a deleted invitation
A response through a link whose invitation is deleted while the response is on its way SHALL be answered with status 404.

#### Scenario: Invitation deleted meanwhile
- **WHEN** Clara sends a response through her link while her invitation is deleted
- **THEN** Adunata answers with status 404 and stores nothing

### Requirement: Response through a replaced link
A response through a personal link that the invitation no longer carries when the response is stored, because the link was replaced or revoked while the response was on its way, SHALL store nothing and SHALL be answered like an invalid link.

#### Scenario: Answer through the old link meanwhile
- **WHEN** Clara saves a response through her old link while an organizer takes her back and notifies the members of "Stimmprobe"
- **THEN** Adunata stores no response, the old link answers like an invalid link and Clara stands at "Stimmprobe" pending with the new link

### Requirement: Page of a taken out link
The page of a taken out link SHALL show place, title and day strip and below them the heading "Nothing more to do for this gathering", in German "Für dieses Treffen ist nichts mehr zu tun", and "If you have questions, speak with the people who plan the gathering.", in German "Hast du Fragen, sprich mit den Leuten, die das Treffen planen.". It SHALL show no form, no response, no attendees and no calendar file. Its browser tab SHALL read the title.

#### Scenario: Taken off a gathering
- **WHEN** Clara, who accepted, was taken off an upcoming gathering and opens her old link
- **THEN** the page shows place, title and day strip, "Nothing more to do for this gathering" and "If you have questions, speak with the people who plan the gathering.", and no form, no "Your response", no attendees and no calendar button

#### Scenario: Taken out of the line-up
- **WHEN** Clara was taken out of the line-up of the project and opens her old link to an upcoming gathering of it
- **THEN** the page shows "Nothing more to do for this gathering" without a form

#### Scenario: Taken out and ended
- **WHEN** Clara was taken off a gathering that has ended since and opens her old link
- **THEN** the page shows "Nothing more to do for this gathering" and no "Your response"

### Requirement: Section "This gathering" on the page of one invitation
For a member whom a line-up of a project of the gathering holds, at a gathering that is neither cancelled nor ended, the page of one invitation SHALL show after "Personal link" the section "This gathering", in German "Dieses Treffen", with "The response lapses and the link to this gathering stops working. {name} stays in the line-up.", in German "Die Antwort verfällt und der Link zu diesem Treffen gilt nicht mehr. {name} wirkt weiter im Projekt mit."

#### Scenario: Gathering in a project
- **WHEN** an organizer opens the page of the invitation of Clara Grün, who is in the line-up, at an upcoming gathering of Weihnachtsoratorium
- **THEN** the section "This gathering" follows "Personal link" with "The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up."

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the page of an invitation at a gathering in no project
- **THEN** the page shows no section "This gathering"

#### Scenario: Cancelled or ended gathering
- **WHEN** an organizer opens the page of an invitation at a cancelled or ended gathering in a project
- **THEN** the page shows no section "This gathering"

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens the page of the invitation of a member whom no line-up of a project of the gathering holds
- **THEN** the page shows no section "This gathering"

### Requirement: Button "Take off this gathering"
The section "This gathering" SHALL hold the button "Take off this gathering", in German "Von diesem Treffen nehmen", with the variant `outline` and the accessible name "Take off this gathering: {name}", in German "{name} von diesem Treffen nehmen". Each accessible name SHALL contain the visible label, ignoring case.

#### Scenario: Accessible name
- **WHEN** an organizer opens the section "This gathering" for Clara Grün
- **THEN** it holds the button "Take off this gathering" with the variant `outline` and the accessible name "Take off this gathering: Clara Grün", in German "Clara Grün von diesem Treffen nehmen"

### Requirement: Action "Set the line-up at this gathering"
While a gathering in a project is neither cancelled nor ended, its section "At this gathering" SHALL offer "Set the line-up at this gathering", in German "Mitwirkende an diesem Treffen festlegen", with the variant `outline`, next to "Set line-up" as a link in the look of a button that opens the page "Line-up at this gathering".

#### Scenario: Open gathering in a project
- **WHEN** an organizer opens the overview of an upcoming gathering in a project
- **THEN** the section "At this gathering" offers "Set the line-up at this gathering", which opens `/gatherings/<id>/line-up`

#### Scenario: Closed gathering
- **WHEN** an organizer opens the overview of a cancelled or ended gathering in a project
- **THEN** the section offers no "Set the line-up at this gathering"

### Requirement: List "Taken out" on the overview
While a gathering in a project is neither cancelled nor ended and a member whom a line-up of its projects holds is taken out there, the section "At this gathering" SHALL show below its links the list "Taken out ({count})", in German "Herausgenommen ({count})", with an `h3` heading. Each row SHALL show the name, muted the section, and the button "Take back", in German "Wieder aufnehmen", with the variant `outline`.

#### Scenario: Two members taken out
- **WHEN** an organizer opens the overview of a gathering at which Clara Grün of "Soprano" and Ben Adler are taken out
- **THEN** the section shows "Taken out (2)" as `h3` with the rows of Ben and Clara, Clara's row shows "Soprano" muted and each row offers "Take back" with an accessible name such as "Take back Clara Grün", in German "Clara Grün wieder aufnehmen"

#### Scenario: Nobody taken out
- **WHEN** nobody is taken out at the gathering
- **THEN** the section shows no list "Taken out"

### Requirement: Taking back on the overview
After "Take back" the row SHALL disappear and, when the server took the member back, "{name} stands at this gathering again, not notified yet.", in German "{name} steht wieder an diesem Treffen, noch nicht benachrichtigt.", SHALL stand in a region with `role="status"`. A failed "Take back" SHALL keep the row and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`.

#### Scenario: Take back one of two
- **WHEN** an organizer chooses "Take back" for Clara Grün while Ben is taken out too
- **THEN** Clara's row disappears, Clara stands in the rows of the overview with "not notified yet", the region reads "Clara Grün stands at this gathering again, not notified yet." and the focus is on "Taken out (1)"

#### Scenario: Take back fails
- **WHEN** the server answers "Take back" with status 500
- **THEN** the row stays and the section shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

### Requirement: Take back of a member who left the line-up
When the server took nobody back, because no line-up of the gathering holds the member any more, the list SHALL reload without the notice that the member stands at this gathering again.

#### Scenario: Member left the line-up meanwhile
- **WHEN** an organizer chooses "Take back" for Ben, whom another organizer has taken out of the line-up meanwhile
- **THEN** the list reloads without Ben and no notice says that Ben stands at this gathering again

### Requirement: Focus after taking back
The focus SHALL move to the heading "Taken out" or, once the list is empty, to the heading of the section.

#### Scenario: Take back the last one
- **WHEN** an organizer chooses "Take back" in the last row of the list
- **THEN** the list is gone and the focus is on the heading "At this gathering"

### Requirement: Everyone taken out
When every member at an open gathering in a project is taken out, the overview SHALL show the section "Nobody at this gathering yet" as for a gathering without members, and that section SHALL also offer "Set the line-up at this gathering" and the list "Taken out".

#### Scenario: All taken out
- **WHEN** an organizer takes every member of the line-up off an upcoming gathering
- **THEN** the overview shows "Nobody at this gathering yet" without a summary, with "Set the line-up at this gathering" and "Taken out" listing every member

### Requirement: Page "Line-up at this gathering"
The page SHALL live at `/gatherings/<id>/line-up` in the whole frame. Its heading `h1` and its browser tab SHALL read "Line-up at {title}", in German "Mitwirkende am Treffen {title}", with the days of the gathering muted below. A gathering in no project, a cancelled one and an ended one SHALL redirect to its overview. A failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set the line-up at this gathering" on the overview of "Stimmprobe"
- **THEN** the page "Line-up at Stimmprobe" opens with the browser tab of the same name and the days of the gathering below the heading

#### Scenario: Gathering in no project
- **WHEN** an organizer opens `/gatherings/<id>/line-up` for a gathering in no project, a cancelled one or an ended one
- **THEN** the overview of that gathering opens

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Parts of the page "Line-up at this gathering"
From top the page SHALL show a `fieldset` with the `legend` "Line-up at this gathering", in German "Mitwirkende an diesem Treffen", the search field with the accessible name "Search members by name", in German "Mitglieder nach Namen suchen", the choice group "Show", in German "Anzeigen", with "All", in German "Alle", "At this gathering", in German "An diesem Treffen", and "Taken out", in German "Herausgenommen", the status line, the rows and the bar with "Save" and "Cancel".

#### Scenario: Order of the parts
- **WHEN** an organizer opens the page "Line-up at this gathering"
- **THEN** the `legend`, the search field "Search members by name", the choice group "Show" with "All" chosen, the status line, the rows and the bar follow each other in this order

### Requirement: Rows of the page "Line-up at this gathering"
The page SHALL list one row per member whom a line-up of a project of the gathering holds and who stands or is taken out there, alphabetical by last name, once also for a member of two line-ups. A ticked checkbox SHALL mean the member stands there. The `label` SHALL hold the name, muted the section and, to the right and muted, the response at this gathering or the change.

#### Scenario: Rows when the page opens
- **WHEN** Clara accepted the gathering, Ben is pending and not notified and Dora is taken out
- **THEN** Clara's row is ticked and shows "Accepted", Ben's row is ticked and shows "Pending" and "not notified yet", and Dora's row is unticked and shows "taken out", in German "herausgenommen"

#### Scenario: Changes in the rows
- **WHEN** an organizer clears the ticks of Clara and Ben and ticks Dora
- **THEN** Clara's row shows "is taken out and the acceptance lapses", in German "wird herausgenommen, die Zusage verfällt", Ben's row shows "is taken out", in German "wird herausgenommen", and Dora's row shows "comes back, not notified yet", in German "kommt wieder dazu, noch nicht benachrichtigt"

### Requirement: Views of the page "Line-up at this gathering"
The view "At this gathering" SHALL list the rows ticked when the view was chosen and the view "Taken out" the rows unticked when it was chosen. A row SHALL stay in place when its tick changes, until the view changes. The page SHALL offer no shortcut by section.

#### Scenario: Row stays in place
- **WHEN** an organizer chooses "At this gathering" and clears the tick of Clara
- **THEN** Clara's row stays in the list until the organizer chooses another view

#### Scenario: View "Taken out"
- **WHEN** an organizer chooses "Taken out" while Dora is taken out
- **THEN** the rows show Dora and no member who stands at the gathering

### Requirement: Status line of the page "Line-up at this gathering"
The status line SHALL read such as "7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse", in German "7 von 25 stehen an diesem Treffen, 18 werden herausgenommen, 11 Zusagen verfallen", counting ticked rows, all rows, the members whose tick was cleared and their accepted and tentative responses. A part with 0 SHALL be left out. The visible line SHALL change at once, and a separate region with `role="status"` SHALL speak it after 500 ms without change.

#### Scenario: Sectional rehearsal
- **WHEN** 25 members stand at a gathering, 11 of the 18 members who are not sopranos accepted or tentatively accepted, and an organizer chooses "Clear all ticks" and ticks the seven sopranos
- **THEN** the status line reads "7 of 25 stand at this gathering, 18 are taken out, 11 acceptances lapse"

#### Scenario: Singular parts
- **WHEN** 25 members stand at the gathering and an organizer clears one tick of a member who accepted
- **THEN** the status line reads "24 of 25 stand at this gathering, one is taken out, one acceptance lapses", in German "24 von 25 stehen an diesem Treffen, einer wird herausgenommen, eine Zusage verfällt"

#### Scenario: Member ticked back
- **WHEN** 24 of 25 members stand at the gathering and an organizer ticks the one who is taken out
- **THEN** the status line reads "25 of 25 stand at this gathering" and the row shows "comes back, not notified yet"

#### Scenario: No change
- **WHEN** 25 members stand at the gathering and nobody is taken out
- **THEN** the status line reads "25 of 25 stand at this gathering"

### Requirement: "Clear all ticks"
While a tick is set, the status line SHALL be followed by "Clear all ticks", in German "Alle Häkchen entfernen", as a button with the variant `outline`. It SHALL clear every tick and move the focus to the status line, which takes the focus by script only.

#### Scenario: Clear all ticks
- **WHEN** an organizer chooses "Clear all ticks"
- **THEN** every row is unticked, the button is gone and the focus is on the status line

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
- **THEN** the place of the rows shows "Nobody from the line-up is at this gathering.", in German "Von den Mitwirkenden ist niemand an diesem Treffen.", without a button

#### Scenario: Only inactive members in the line-up
- **WHEN** the line-up of a project holds only inactive members, an organizer creates a gathering in that project and opens the page "Line-up at this gathering" of it
- **THEN** the place of the rows shows "Nobody from the line-up is at this gathering." without a button, and the page of the project still lists these members

### Requirement: Saving the line-up at a gathering
"Save" and "Cancel" SHALL stand in the bar of the page "Set line-up" with its region with `role="alert"`. "Save" SHALL take off every member whose tick was cleared and take back every member who was ticked, in one step, and open the overview with "{count} members of the line-up taken out.", in German "{count} Mitwirkende herausgenommen.", as an `Alert` of the kind success with `data-arrival-focus`. "Save" without a change and "Cancel" SHALL open the overview without a notice and change nothing.

#### Scenario: Sectional rehearsal of 18 out of 25
- **WHEN** an organizer clears all ticks, ticks the seven sopranos and chooses "Save"
- **THEN** 18 members are taken out at the gathering, their responses are deleted, no mail is queued and the overview opens with the focus on "18 members of the line-up taken out." and lists 7 rows

#### Scenario: One member
- **WHEN** an organizer clears one tick and chooses "Save"
- **THEN** the overview opens with "One member of the line-up taken out.", in German "Ein Mitwirkender herausgenommen."

#### Scenario: Members taken back
- **WHEN** an organizer clears two ticks, ticks two members who are taken out and chooses "Save"
- **THEN** the overview opens with "2 members of the line-up taken out. 2 are back at this gathering, not notified yet.", in German "2 Mitwirkende herausgenommen. 2 stehen wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Only taken back
- **WHEN** an organizer ticks one member who is taken out and chooses "Save"
- **THEN** the overview opens with "One is back at this gathering, not notified yet.", in German "Einer steht wieder an diesem Treffen, noch nicht benachrichtigt."

#### Scenario: Save without a change
- **WHEN** an organizer chooses "Save" without a change of a tick
- **THEN** the overview opens without an alert about the line-up

#### Scenario: Cancel
- **WHEN** an organizer clears ticks and chooses "Cancel"
- **THEN** the overview opens and nobody is taken out

### Requirement: Failed save of the line-up at a gathering
A failed save SHALL show the text that "Text of a failed action" of `user-interface` gives in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays, and ticking a row hides the error

### Requirement: Narrow parts of taking out at a gathering
The section "This gathering", the list "Taken out" and the page "Line-up at this gathering" SHALL hold at 320 px, at 390 px with text at 200 % and in a wide container, in light and dark and with forced colours. A name or title of 100 characters SHALL break and never be cut, and the page SHALL scroll only vertically. The bar SHALL never cover the focused checkbox.

#### Scenario: Long name at enlarged text
- **WHEN** the page "Line-up at this gathering" lists a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible, "Clear all ticks" wraps inside the page and the page has no horizontal scrollbar

#### Scenario: Long name in the list "Taken out"
- **WHEN** the list "Taken out" on the overview holds that member at 320 px
- **THEN** the whole name and "Take back" stay inside the section

### Requirement: Name of the staffing block
The staffing block SHALL carry the accessible name "Staffing", in German "Besetzung", as a region in every state: folded and open in a narrow container and open in a wide one. The number of sections SHALL be no part of the name. The trigger of the fold SHALL keep the number of sections in its text while the block is folded.

#### Scenario: Folded in a narrow container
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the page has a region named exactly "Staffing", in German "Besetzung", and its trigger reads "Staffing" with "13 sections", in German "13 Register"

#### Scenario: Open in a narrow and in a wide container
- **WHEN** the organizer unfolds the block at 390 px and then opens the overview at 1280 px
- **THEN** in both states the page has a region named exactly "Staffing", in German "Besetzung"

### Requirement: Control characters in the comment
Adunata SHALL refuse a response whose comment, after trimming, holds a control character of the Unicode category Cc other than line feed, carriage return and tab. It SHALL answer with status 422 and the code `invalid` at the field `comment` and store nothing, after `tooLong`. The rule SHALL hold on the personal link of a gathering, the link of a project and the response an organizer enters for a member.

#### Scenario: NUL through the personal link
- **WHEN** a member declines through the personal link with a comment that holds U+0000 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and stores no response

#### Scenario: NUL through the link of a project
- **WHEN** an asked member declines a gathering through the link of a project with a comment that holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and stores no decline

#### Scenario: NUL entered by an organizer
- **WHEN** an organizer enters a response for a member with a comment that holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and keeps the stored response

#### Scenario: Line breaks and tabs are kept
- **WHEN** a member saves a comment with a carriage return, a line feed and a tab between words
- **THEN** Adunata stores the comment with them

### Requirement: Message for an invalid comment
When the server refuses the comment with the code `invalid`, the response form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field "Comment (optional)", in German "Kommentar (freiwillig)". An `invalid` at the arrival or the departure SHALL keep its message about the time.

#### Scenario: Invalid comment
- **WHEN** a member saves a response and the server refuses the comment with the code `invalid`
- **THEN** the field "Comment (optional)" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

#### Scenario: Invalid time keeps its message
- **WHEN** the server refuses the arrival with the code `invalid`
- **THEN** the form shows "Choose a time within the days of the gathering in steps of 30 minutes." at the arrival

### Requirement: Closing the dialog "Remind members?" during the send
While the send runs, Escape, "Back" and a click outside the dialog "Remind members?" SHALL leave it open, and "Back" SHALL be disabled like "Send reminders". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again. While the send and the reload of the overview run, the button "Remind 2 members" SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "2 reminders sent."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Send reminders" and the server has not answered yet
- **THEN** "Back" and "Send reminders" are disabled, a click on "Back" leaves the dialog open and the button "Remind 2 members" has `aria-disabled="true"`

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Send reminders" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Send reminders", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it

### Requirement: Closing the dialog of "Notify line-up" on the overview during the send
While the send runs, Escape, "Back" and a click outside the dialog "Notify the line-up?" SHALL leave it open, and "Back" SHALL be disabled like "Notify". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "4 members of the line-up notified."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Notify" and the server has not answered yet
- **THEN** "Back" and "Notify" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Notify" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Notify", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Notify line-up (4)"

### Requirement: Focus after a failed save of a response
After a save of the response form that fails and shows its text in its alert region, the focus SHALL lie on the save button the person pressed, "Save response", in German "Antwort speichern", or "Save decline", in German "Absage speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body. A refusal with 422 for a field SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** a member chooses "No", in German "Nein", on the page of a personal link, presses "Save response" and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save response" is enabled and has the focus

#### Scenario: Failed save of a decline
- **WHEN** the deadline has passed, a member presses "I decline", in German "Ich sage ab", then "Save decline", and the server answers `PUT /api/invitation/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save decline" is enabled and has the focus

#### Scenario: Failed save on a member's behalf
- **WHEN** an organizer chooses "No" in the form of the page of one invitation, presses "Save response" and the server answers `PUT /api/invitations/{id}/response` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save response" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** a member chooses "Yes", in German "Ja", fills in the form, presses "Save response" and the server refuses the save with 422 for the field of the free seats
- **THEN** the field "How many seats are free, not counting you?", in German "Wie viele Plätze sind frei, ohne dich?", has the focus

#### Scenario: Focus moved on during the save
- **WHEN** a member presses "Save response" on the card of one gathering on the page of a project, moves the focus into the comment of another card while the save runs, and the server answers with status 500
- **THEN** the first card shows "This did not work. If it happens again, tell the operator the error {id}." and the focus stays in the comment of the other card

### Requirement: Question before taking off a gathering
"Take off this gathering", in German "Von diesem Treffen nehmen", SHALL open the question "Take {name} off this gathering?", in German "{name} von diesem Treffen nehmen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section "This gathering" as its description.

#### Scenario: Question
- **WHEN** an organizer presses "Take off this gathering" on the page of the invitation of Clara Grün
- **THEN** no request goes out and the question "Take Clara Grün off this gathering?", in German "Clara Grün von diesem Treffen nehmen?", shows "The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up.", in German "Die Antwort verfällt und der Link zu diesem Treffen gilt nicht mehr. Clara Grün wirkt weiter im Projekt mit.", and the buttons "Back", in German "Zurück", and "Take off this gathering"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Clara stays at the gathering

### Requirement: Outcome of a confirmed taking off a gathering
After the confirmation of the question, Adunata SHALL take the member off the gathering and open its overview with "{name} was taken off this gathering.", in German "{name} ist von diesem Treffen genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay at the gathering.

#### Scenario: Confirm
- **WHEN** an organizer presses "Take off this gathering" for Clara Grün and confirms the question
- **THEN** the overview of the gathering opens with the focus on "Clara Grün was taken off this gathering." and lists Clara under "Taken out"

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Clara stays at the gathering

### Requirement: Long section names in the overview
The overview SHALL show a section name of 100 characters without a space whole wherever it names the section, and the name SHALL wrap inside its place. That covers the button in the staffing block, the chip of the group "Sections", in German "Register", the count above the list, the heading of a group and the row of a member. At 320 px, at 390 px with text at 200 % and at 1280 px the page SHALL scroll only vertically.

#### Scenario: Button and chip on a narrow screen
- **WHEN** a gathering without a project invited one member of a section named 100 times the letter W, and an organizer opens its overview at 320 px and at 390 px with the text enlarged to 200 %, with "More filters", in German "Weitere Filter", closed and again with it open
- **THEN** the button in the staffing block and, once "More filters" is open, the chip each show all 100 letters inside their own edges and inside the screen, and `document.documentElement.scrollWidth` is not larger than its `clientWidth`

#### Scenario: Button and chip on a wide screen
- **WHEN** an organizer opens the same overview at 1280 px
- **THEN** the button in the staffing block shows all 100 letters inside its column and does not reach into the sentence beside it, the chip shows all 100 letters inside its own edges, and `document.documentElement.scrollWidth` is not larger than its `clientWidth`

#### Scenario: Filter of the section is on
- **WHEN** the organizer presses the name of that section in the staffing block and views the overview at each of the three sizes
- **THEN** the button and the chip with their check marks and the count above the list show the whole name, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** the organizer leaves "Group by", in German "Gruppieren nach", on "Section", in German "Register", and views the overview at each of the three sizes
- **THEN** the heading of the group shows the whole name followed by "(1)", and the page scrolls only vertically

#### Scenario: Row of a member
- **WHEN** an organizer opens the same overview at each of the three sizes and chooses "Status" in "Group by", in German "Gruppieren nach"
- **THEN** the row of the member shows all 100 letters of the section name inside the screen, and the page scrolls only vertically

### Requirement: Resend button in a row of the overview
While the gathering is neither cancelled nor ended, the button "Send invitation", in German "Einladung senden", SHALL stand after both notices and send the invitation again once the organizer has confirmed. While the gathering is cancelled and has not ended, the button "Send cancellation", in German "Absage senden", SHALL stand only after "mail failed", in German "Mail gescheitert", and send the cancellation again once the organizer has confirmed.

#### Scenario: Failed cancellation
- **WHEN** the cancellation mail to Emil Petersen failed and the cancelled gathering has not ended
- **THEN** his row shows "mail failed", in German "Mail gescheitert", and a button "Send cancellation", in German "Absage senden", with the accessible name "Send cancellation to Emil Petersen", in German "Absage senden an Emil Petersen", which sends after the confirmation `POST /api/invitations/{id}/cancellation-mail` and no `POST /api/invitations/{id}/resend`

#### Scenario: Revoked link at a cancelled gathering
- **WHEN** the link of a member is revoked, no mail to the member failed and the gathering is cancelled
- **THEN** the row shows "link revoked", in German "Link widerrufen", and no button to resend

#### Scenario: Failed invitation mail before the cancellation
- **WHEN** the invitation mail to a member failed and an organizer cancels the gathering on its page
- **THEN** the row shows neither "mail failed", in German "Mail gescheitert", nor a button to resend, also when the overview then fails to load, until a loaded overview says that the cancellation mail failed

#### Scenario: Open gathering
- **WHEN** the invitation mail to a member failed, the gathering is open and an organizer confirms "Send invitation"
- **THEN** the page sends `POST /api/invitations/{id}/resend` and no `POST /api/invitations/{id}/cancellation-mail`

### Requirement: No resend button after the end of a gathering
Once the gathering has ended, no row of the overview SHALL show "Send invitation" or "Send cancellation".

#### Scenario: Cancelled gathering that has ended
- **WHEN** the cancellation mail to a member failed and the cancelled gathering has ended
- **THEN** the row shows "mail failed", in German "Mail gescheitert", and no button to resend

### Requirement: Days of a period checked on saving
On saving, the form SHALL refuse an arrival or a departure on a day outside the gathering, also a stored one, with "Choose a day from March 12 to March 14.", in German "Wähle einen Tag vom 12. bis 14. März.", at the field and with the days of the gathering. It SHALL then send nothing and move the focus to the first such field.

#### Scenario: Day after the gathering
- **WHEN** a member of a gathering from 12 to 14 March 2027 chooses 20 March 2027 as the arrival in a native day field whose picker offers that day, and presses "Save response", in German "Antwort speichern"
- **THEN** the arrival shows the message and has the focus, the departure is unchanged and nothing is sent

#### Scenario: Stored day outside a shortened gathering
- **WHEN** a member opens a stored response whose arrival lies before the new first day of the gathering and presses "Save response"
- **THEN** the form shows the message only after the press and sends nothing

#### Scenario: Cleared day
- **WHEN** a member clears the day of arrival on a phone and presses "Save response"
- **THEN** the arrival shows "Choose both a day and a time.", in German "Wähle Tag und Uhrzeit.", and nothing is sent

### Requirement: Period with a day outside the gathering
An arrival outside the gathering SHALL not move the departure. While a day lies outside the gathering, the form SHALL hide the preview and not compare arrival and departure.

#### Scenario: Arrival after the gathering
- **WHEN** a member of a gathering from 12 to 14 March with departure on 13 March chooses 20 March as the arrival in a native day field
- **THEN** the departure stays 13 March without a message and the preview disappears

### Requirement: Stored time on a gathering of one day
The form of a gathering of one day has no field for the day. It SHALL drop a stored arrival or departure on another day, because nobody could see or change that day there. The form then shows the period that it saves. A time that the member enters in the open form SHALL move to the only day. The form SHALL follow the days of the gathering while it is open, so a dropped day returns when the gathering gets its days back.

#### Scenario: Stored period of a gathering shortened to one day
- **WHEN** a member opens a stored response from 12 March at 18:00 to 13 March at 15:00 after the gathering was shortened to 13 March, and presses "Save response"
- **THEN** the form sends no arrival and 13 March at 15:00 as the departure

### Requirement: Page of one invitation in two groups
From a window of 74rem the page of one invitation SHALL show the response at the left and the sections "Personal link", in German "Persönlicher Link", and "This gathering", in German "Dieses Treffen", below each other at the right, as "Pages with two groups" of `user-interface` describes. It SHALL do so only while at least one of these two sections shows. The days of the gathering and the status SHALL stay above both groups.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the page of the invitation of a member of the line-up at an upcoming gathering of a project at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Personal link" stands right of the response with its top edge at the same height, and "This gathering" stands 1rem below "Personal link"
- **AND** at 1183 px the three sections stand below each other, each 34rem wide

#### Scenario: Gathering without a project
- **WHEN** an organizer opens the page of an invitation at an upcoming gathering in no project at 1280 px
- **THEN** "Personal link" stands alone at the right of the response

#### Scenario: Nothing for the right group
- **WHEN** an organizer opens the page of an invitation at a cancelled gathering and at an ended one at 1920 px
- **THEN** the response stands in the narrow column with nothing beside it

#### Scenario: Long title of the gathering
- **WHEN** the title of the gathering has 100 characters without a space and an organizer opens the page of an invitation at 1280 px
- **THEN** the days stand above both groups, the groups stand side by side and the page does not scroll sideways

### Requirement: Alert after a failed download of the overview
When the download of the CSV file fails, the overview SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error directly below the link and its notice. The next press that downloads the file SHALL remove the alert.

#### Scenario: Refused download
- **WHEN** an organizer presses "Download CSV" and the server answers with 500
- **THEN** the region with `role="alert"` below the link shows "This did not work. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error

#### Scenario: Success after a failure
- **WHEN** the overview shows the alert, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** the browser saves the file and the alert is gone

#### Scenario: Failure with the keyboard
- **WHEN** an organizer moves the focus to "Download CSV", presses Enter and the download fails
- **THEN** the alert shows and the focus is still on "Download CSV"

#### Scenario: Download for a deleted gathering
- **WHEN** an organizer presses "Download CSV" and the server answers with 404
- **THEN** the region with `role="alert"` below the link shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", as an `Alert` of the kind error

#### Scenario: Download after the session ended
- **WHEN** an organizer presses "Download CSV" and the server answers with 401
- **THEN** the sign-in page opens and the region with `role="alert"` below the link stays empty

### Requirement: Answers that count as a failed download of the overview
Any answer other than the file and a missing answer SHALL count as a failure of the download of the CSV file. After an answer with status 401, "Failure after the session ended" of `user-interface` SHALL apply instead.

#### Scenario: No connection
- **WHEN** an organizer presses "Download CSV" and the request gets no answer
- **THEN** the overview stays and shows the alert of a failed download

#### Scenario: Answer without a file
- **WHEN** an organizer presses "Download CSV" and the answer has status 200 but names no file, as the sign-in page of a proxy does
- **THEN** the browser saves no file and the overview shows the alert of a failed download

### Requirement: Announcement of a failed download of the overview
An alert of a failed download that appears while the overview is open SHALL stand in a region with `role="alert"` that exists before the failure. For an alert that shows from the moment the overview opens, the requirement "Announcement of a failure after a return" applies instead.

#### Scenario: Region before the failure
- **WHEN** an organizer opens the overview without an alert, presses "Download CSV" and the download fails
- **THEN** the alert appears in a region with `role="alert"` that was there and empty before the failure

### Requirement: One download of the overview at a time
A press on "Download CSV" while its download runs SHALL start no second download.

#### Scenario: Second press while the download runs
- **WHEN** an organizer presses "Download CSV" twice before the server answers
- **THEN** exactly one request for the file goes out and the browser saves one file

### Requirement: Press on the download link with a modifier key
A press on "Download CSV" with Ctrl, Cmd or Shift SHALL do what the browser does with any other link. The overview SHALL then fetch no file itself and show no new alert. An alert of an earlier failure SHALL stay as it is.

#### Scenario: New tab
- **WHEN** an organizer presses "Download CSV" with the key that opens a link in a new tab
- **THEN** the browser opens the address of the file in a new tab and the overview stays as it is

#### Scenario: Modifier key after a failure
- **WHEN** the overview shows the alert of a failed download and the organizer presses "Download CSV" with Ctrl, Cmd or Shift
- **THEN** the alert still shows and the overview requests no file

### Requirement: Check of the times of a response in the client
The response form SHALL refuse an arrival or a departure whose minute is neither 00 nor 30 before it sends anything. The field SHALL then show the message that the form shows when the server refuses that time with the code `invalid`.

#### Scenario: Time between the steps
- **WHEN** a member enters the arrival 18:10 and presses "Save response", in German "Antwort speichern"
- **THEN** Adunata sends no request, the field of the arrival has `aria-invalid="true"` and the focus and shows the message for an invalid arrival

#### Scenario: Time on a step
- **WHEN** a member enters the arrival 18:30 and every other answer is complete
- **THEN** the form sends the response

### Requirement: Check of the comment in the client
The response form SHALL refuse a comment that holds a control character other than a line break or a tab before it sends anything. The field of the comment SHALL take no more than the server accepts. It SHALL take at most 2000 UTF-16 code units, so a character outside the Basic Multilingual Plane counts as two.

#### Scenario: Comment at the limit with characters outside the Basic Multilingual Plane
- **WHEN** a member fills the comment with the character U+1D11E until the field takes no more and presses "Save response"
- **THEN** the field holds 1000 of them, the form sends the response and the server stores the comment

#### Scenario: Control character in the comment
- **WHEN** a member pastes a comment that holds the character U+0007 and presses "Save response"
- **THEN** Adunata sends no request and the field shows the message that the form shows when the server refuses the comment with the code `invalid`

#### Scenario: Line break in the comment
- **WHEN** a member enters a comment of two lines
- **THEN** the form sends the response

### Requirement: State of the overview download per gathering
The alert of a failed download and a running download of the CSV file SHALL belong to one gathering. The overview of another gathering SHALL show no alert of that download and SHALL start its own download on a press, also when the organizer reaches it through the browser history.

#### Scenario: Alert stays with its gathering
- **WHEN** the download of one gathering has failed and the organizer goes through the browser history straight to the overview of another gathering whose data is already loaded
- **THEN** the overview of the other gathering shows no alert

#### Scenario: Press while the download of another gathering runs
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and presses "Download CSV" there
- **THEN** a request for the file of the other gathering goes out at once and the browser saves that file

#### Scenario: Late failure of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the download then fails
- **THEN** the overview of the other gathering shows no alert

### Requirement: Overview download after leaving the overview
A download of the CSV file SHALL go on after the organizer has left its overview, and the browser SHALL save its file. After a return while it runs, a press SHALL start no second download. After a failure, the overview of its gathering SHALL show the alert, also after a return, until the next press that downloads the file or until the client loads anew. After an answer with status 401 no alert SHALL show, also not after a new sign-in.

#### Scenario: Late success of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the server then answers with the file
- **THEN** the browser saves the file of the first gathering under its name and the overview of the other gathering shows no alert

#### Scenario: Return while the download runs
- **WHEN** the download of one gathering still runs, the organizer goes to the overview of another gathering, returns through the browser history and presses "Download CSV" again
- **THEN** no second request goes out and the browser saves one file once the server answers

#### Scenario: Return after a late failure
- **WHEN** the download of one gathering has failed with status 500 while the organizer was on the overview of another gathering and the organizer returns to the first one
- **THEN** the overview of the first gathering shows "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: Session ended after leaving the overview
- **WHEN** the download still runs, the organizer opens the list of members, the server answers the download with status 401 and the organizer signs in again in the same tab
- **THEN** the sign-in page opened, the list of members opens after signing in, and the overview of the gathering shows no alert

### Requirement: Announcement of a failure after a return
An alert of a failed download that shows from the moment the overview opens SHALL stand in no region with `role="alert"`. The next press that downloads the file SHALL bring the region back before that download can fail, so that a screen reader announces a new failure.

#### Scenario: Alert on the opened overview
- **WHEN** the download of a gathering has failed and the organizer leaves its overview and returns to it
- **THEN** the overview shows the alert and it carries no live role

#### Scenario: New failure after a return
- **WHEN** the overview has opened with the alert, the organizer presses "Download CSV" and the download fails again
- **THEN** the alert shows in a region with `role="alert"` that was there and empty while the download ran

### Requirement: Overview download of another organizer
The alert of a failed download and a running download SHALL belong to the organizer who started it. Another organizer who signs in afterwards without loading the client anew SHALL see no alert of it and SHALL start a download of their own on a press.

#### Scenario: Another organizer signs in
- **WHEN** the download of one organizer has failed, the organizer signs out and another one signs in and opens the overview of the same gathering
- **THEN** the overview shows no alert

### Requirement: Time limit of the overview download
A download of the CSV file that the overview fetches itself and that has not finished 30 seconds after the press SHALL end and count as failed. The limit SHALL NOT apply to a press with Ctrl, Cmd or Shift, which the browser handles. The limit SHALL cover the wait for the answer and the transfer of the whole file. The overview SHALL then show the alert of a failed download and keep its search, filters and rows. The next press on "Download CSV" SHALL start a new download.

#### Scenario: No answer within the limit
- **WHEN** an organizer searches the overview for "Anna", presses "Download CSV" and the server sends no answer within 30 seconds
- **THEN** the browser saves no file, the overview shows "The server did not answer. Try again in a moment." as after any other download without an answer, and it still shows "Anna" in the search and the rows that match it

#### Scenario: File stalls on its way
- **WHEN** an organizer presses "Download CSV", the server starts to send the file and the rest does not arrive within 30 seconds of the press
- **THEN** the browser saves no file and the overview shows the same alert

#### Scenario: Next press after the limit
- **WHEN** a download has ended at the limit, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** a second request goes out, the browser saves the file and the alert is gone

### Requirement: Days of the gathering on the page of one invitation
The page of one invitation SHALL show the days of the gathering as muted text without a link directly below its main heading, in the format of the page "Line-up at this gathering". It SHALL show them for every gathering, also for a cancelled and an ended one. The status and the note on who changed the response SHALL follow below the days. The main area SHALL hold no link to the gathering.

#### Scenario: Gathering of several days
- **WHEN** an organizer opens the page of an invitation at a gathering from 2027-03-12 to 2027-03-14
- **THEN** "Fri, March 12 – Sun, March 14, 2027", in German "Fr., 12. – So., 14. März 2027", stands between the main heading and the status
- **AND** the main area holds no link with the title of the gathering, and the breadcrumbs still link to the gathering

#### Scenario: Gathering of one day
- **WHEN** an organizer opens the page of an invitation at a gathering whose first and last day are 2027-03-12
- **THEN** the line below the main heading reads "Fri, March 12, 2027", in German "Fr., 12. März 2027"

#### Scenario: Closed gathering
- **WHEN** an organizer opens the page of an invitation at a cancelled gathering and at an ended one
- **THEN** both pages show the days of the gathering below the main heading

### Requirement: Time of the last change as an instant
The overview of a gathering in the API SHALL give the time of the last change to a response as an RFC 3339 string in UTC with `Z`. The page of one invitation SHALL show that time in the time zone of the instance, whatever time zone the browser uses. Without a time zone it can use, the page SHALL leave out the line of the last change and show everything else.

#### Scenario: Form in the API
- **WHEN** a member changed a response on 16 December 2026 at 18:04:00 in an instance with the time zone Europe/Berlin and an organizer reads the overview of the gathering in the API
- **THEN** the time of the last change of that response is `2026-12-16T17:04:00Z`

#### Scenario: Browser in another time zone
- **WHEN** the time of the last change is `2026-12-16T17:04:00Z`, the instance has the time zone Europe/Berlin and an organizer whose browser uses the time zone America/New_York opens the page of the invitation in English
- **THEN** the page names "Dec 16, 2026, 18:04" as the time of the last change

#### Scenario: Change during daylight saving time
- **WHEN** the time of the last change is `2027-07-01T16:30:00Z` and the instance has the time zone Europe/Berlin
- **THEN** the page of the invitation names 18:30 on 1 July 2027

#### Scenario: Settings that do not load
- **WHEN** an organizer opens the page of an invitation and the request for the settings fails
- **THEN** the page shows the response and its form and no line of the last change

#### Scenario: Response without a change
- **WHEN** an organizer reads the overview of a gathering with a member who has not answered
- **THEN** the time of the last change of that member is `null`

### Requirement: Times in the calendar file
For a gathering with times `DTSTART` SHALL be the start and `DTEND` the end, each as the time on the wall with the parameter `TZID` that names its time zone, and without `VALUE=DATE`.

#### Scenario: Start and end in one time zone
- **WHEN** a member downloads the file of a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00, both in Europe/Berlin
- **THEN** the file holds `DTSTART;TZID=Europe/Berlin:20270312T180000` and `DTEND;TZID=Europe/Berlin:20270314T150000`

#### Scenario: Start and end in two time zones
- **WHEN** a gathering starts on 12 March 2027 at 08:00 in Europe/Berlin and ends on 14 March 2027 at 21:00 in Europe/Lisbon
- **THEN** the file holds `DTSTART;TZID=Europe/Berlin:20270312T080000` and `DTEND;TZID=Europe/Lisbon:20270314T210000`

#### Scenario: Time that the clock skips
- **WHEN** a gathering starts on 28 March 2027 at 02:30 in Europe/Berlin
- **THEN** the file holds `DTSTART;TZID=Europe/Berlin:20270328T023000`

### Requirement: Time zones in the calendar file
A file with times SHALL hold one `VTIMEZONE` before the first `VEVENT` for each distinct time zone that its entries name, with that name as `TZID`.

#### Scenario: One zone in winter
- **WHEN** a member downloads the file of a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00, both in Europe/Berlin
- **THEN** the file holds one `VTIMEZONE` with `TZID:Europe/Berlin` and a `STANDARD` part with `DTSTART:20261025T030000`, `TZOFFSETFROM:+0200` and `TZOFFSETTO:+0100` before a `DAYLIGHT` part with `DTSTART:20270328T020000`, `TZOFFSETFROM:+0100` and `TZOFFSETTO:+0200`

### Requirement: Parts of a time zone in the calendar file
A `VTIMEZONE` SHALL hold one `STANDARD` or `DAYLIGHT` part for each rule of the zone that holds at a time of an entry and for the rule that follows it, if any, with `DTSTART` as the local time at which the rule began, `TZOFFSETFROM` and `TZOFFSETTO`, and no `RRULE`. A time that the clock skips SHALL count for the rule before the change and the rule after it. A zone that never changed its offset SHALL get one `STANDARD` part with `DTSTART:19700101T000000`.

#### Scenario: Gathering across the change of the clocks
- **WHEN** a gathering starts on 27 March 2027 at 18:00 and ends on 28 March 2027 at 15:00, both in Europe/Berlin
- **THEN** the `VTIMEZONE` holds the `STANDARD` part that starts `20261025T030000`, the `DAYLIGHT` part that starts `20270328T020000` and the `STANDARD` part that starts `20271031T030000`

#### Scenario: Two zones
- **WHEN** a gathering starts on 12 March 2027 in Europe/Berlin and ends on 14 March 2027 in Europe/Lisbon
- **THEN** the file holds a `VTIMEZONE` for Europe/Berlin and one for Europe/Lisbon, and the `STANDARD` part of Europe/Lisbon holds `DTSTART:20261025T020000`, `TZOFFSETFROM:+0100` and `TZOFFSETTO:+0000`

#### Scenario: Start in the gap of the clocks
- **WHEN** a gathering starts on 28 March 2027 at 02:30 and ends on the same day at 15:00, both in Europe/Berlin
- **THEN** the `VTIMEZONE` holds the `STANDARD` part that starts `20261025T030000`, the `DAYLIGHT` part that starts `20270328T020000` and the `STANDARD` part that starts `20271031T030000`

#### Scenario: Zone without a change
- **WHEN** a gathering has both times in the time zone UTC
- **THEN** the file holds one `VTIMEZONE` with `TZID:UTC` and one `STANDARD` part with `DTSTART:19700101T000000`, `TZOFFSETFROM:+0000` and `TZOFFSETTO:+0000`

#### Scenario: Cancelled gathering with times
- **WHEN** a member downloads the file of a cancelled gathering with times
- **THEN** the file holds the same `DTSTART`, `DTEND` and `VTIMEZONE` as before the cancellation and `STATUS:CANCELLED`

### Requirement: Times of a gathering below its day strip
The response page and the overview of a gathering SHALL show the times of a gathering with times in the compact form of `user-interface` in a line directly below the day strip and above the line that names its projects, which stands above the note of a cancelled gathering as before. The line SHALL have the size and colour of normal text and SHALL be muted for a cancelled gathering. The day strip and its name for screen readers SHALL stay as they are.

#### Scenario: Response page
- **WHEN** a member opens the personal link of a gathering from Friday 18:00 to Sunday 15:00
- **THEN** the page shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", directly below the day strip

#### Scenario: Overview with two time zones
- **WHEN** an organizer opens the overview of a gathering that starts on Friday at 18:00 in Europe/Berlin and ends on Sunday at 15:00 in Europe/Helsinki
- **THEN** the line reads "Fri 18:00 (Berlin time) to Sun 15:00 (Helsinki time)", in German "Fr., 18:00 (Ortszeit Berlin) bis So., 15:00 (Ortszeit Helsinki)"

#### Scenario: Cancelled gathering
- **WHEN** a member opens the personal link of a cancelled gathering with times
- **THEN** the line is muted and only the days of the strip are struck through

#### Scenario: Gathering without times
- **WHEN** a member opens the personal link of a gathering without times whose days are not marked
- **THEN** the page shows no such line

### Requirement: Marked days below the day strip
With marked days the line directly below the day strip SHALL carry the mark and SHALL also show for a gathering without times, as "Marked days beside their days" of `user-interface` says.

#### Scenario: Marked days
- **WHEN** a member opens the personal link of a gathering from Friday 18:00 to Sunday 15:00 with marked days
- **THEN** the line reads "Probably Fri 18:00 to Sun 15:00", in German "Voraussichtlich Fr., 18:00 bis So., 15:00"

### Requirement: The whole time of a gathering with times
For a gathering with times the second line of "The whole time", in German "Die ganze Zeit", SHALL be the compact form of `user-interface`.

#### Scenario: Three days with times
- **WHEN** a member opens the response form of a gathering from Friday 18:00 to Sunday 15:00
- **THEN** the second line of "The whole time" reads "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00"

#### Scenario: Gathering without times
- **WHEN** a member opens the response form of a gathering from Friday to Sunday without times
- **THEN** the second line reads "Friday to Sunday", in German "Freitag bis Sonntag"

### Requirement: Period starts with the times of the gathering
For a gathering with times, "Only part of the time", in German "Nur zeitweise", chosen for the first time SHALL start with the first day at the start time as the arrival and the last day at the end time as the departure. The form SHALL take the digits of each time and not convert them between time zones. A stored arrival or departure SHALL stay.

#### Scenario: Evening rehearsal
- **WHEN** a member of a gathering of one day from 19:00 to 21:30 chooses "Only part of the time" for the first time
- **THEN** the fields hold 19:00 and 21:30

#### Scenario: Gathering without times
- **WHEN** a member of a gathering of 3 days without times chooses "Only part of the time" for the first time
- **THEN** arrival is the first day at 18:00 and departure the last day at 15:00

#### Scenario: Stored period
- **WHEN** a member opens a stored response with an arrival at 20:00 for a gathering that starts at 18:00
- **THEN** the arrival stays 20:00

### Requirement: Times of the gathering between the steps of a period
A start time between two steps of 30 minutes SHALL become the step before it as the arrival, and an end time the step after it as the departure. An end time after 23:30 SHALL become 23:30. When the departure would then not lie after the arrival, the form SHALL start with the values of a gathering without times.

#### Scenario: Times between the steps
- **WHEN** a gathering starts on Friday at 18:15 and ends on Sunday at 14:45
- **THEN** the arrival is Friday at 18:00 and the departure Sunday at 15:00

#### Scenario: End close to midnight
- **WHEN** a gathering ends at 23:45
- **THEN** the departure is 23:30 on the last day

#### Scenario: Digits in the wrong order
- **WHEN** a gathering of one day starts at 18:00 in Europe/Berlin and ends at 17:30 in Europe/Lisbon and a member chooses "Only part of the time" for the first time
- **THEN** the fields hold 10:00 and 18:00 and the form shows no message

#### Scenario: Short gathering late in the evening
- **WHEN** a gathering of one day lasts from 23:35 to 23:50
- **THEN** the fields hold 10:00 and 18:00

### Requirement: Response through a link that no longer opens the gathering
When a member saves a response and the server answers with status 404, the form SHALL keep every value and SHALL show in its alert region "You can no longer answer for this gathering through this link. Look for a newer mail. If you find none, ask the people who plan the gathering.", in German "Über diesen Link kannst du für dieses Treffen nicht mehr antworten. Such nach einer neueren Mail. Findest du keine, frag die Leute, die das Treffen planen."

#### Scenario: Personal link replaced meanwhile
- **WHEN** a member saves a response on the page of a personal link that was replaced after the page opened
- **THEN** the form shows the text and keeps every value

#### Scenario: Taken off one gathering meanwhile
- **WHEN** a member of the line-up saves a response on a card of the page of a project after an organizer took the member off that gathering
- **THEN** the card shows the text and keeps every value, and the other cards still save

#### Scenario: Response on behalf of a member taken out
- **WHEN** an organizer saves a response for a member who was taken out at the gathering meanwhile
- **THEN** the form shows "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen."

### Requirement: Late response of an asked member on a card
When an asked member saves a card after the deadline, the card SHALL show "The deadline for responses has passed in the meantime.", in German "Die Frist für Antworten ist inzwischen abgelaufen.", because only a member of the line-up can still decline.

#### Scenario: Asked member after the deadline
- **WHEN** an asked member saves "Yes" on a card and the server refuses it with the code `deadlinePassed`
- **THEN** the card shows that text and does not offer a decline

### Requirement: Failed download of the calendar file
When the calendar file fails to load, the page SHALL show the text that "Text of a failed action" of `user-interface` gives. For a status 404 it SHALL show "The calendar file could not be loaded. Reload the page and try again.", in German "Die Kalenderdatei ließ sich nicht laden. Lade die Seite neu und versuche es noch einmal."

#### Scenario: Error inside Adunata
- **WHEN** a member presses "Add to calendar", in German "In Kalender eintragen", and the server answers with status 500 and an identifier
- **THEN** the page shows "This did not work. If it happens again, tell the operator the error {id}."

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

### Requirement: Fold of the staffing block across tabs and without storage
When an organizer folds or unfolds the staffing block in one tab and the browser stores it, the block in every other open tab of the same browser SHALL follow without a reload while its container is narrow. When the browser refuses to store it, Adunata SHALL keep the choice until the page reloads or another tab stores one, also on the overview of another gathering.

#### Scenario: Unfolded in another tab
- **WHEN** two tabs show the folded staffing block at 390 px and an organizer unfolds it in one of them
- **THEN** the block is unfolded in the other tab too

#### Scenario: Refused choice on another gathering
- **WHEN** the browser refuses to write to the storage of the device, an organizer unfolds the block of a gathering at 390 px while the ensemble has 13 sections and then opens the overview of another gathering
- **THEN** the block of the other gathering opens unfolded

### Requirement: Sign of the overview download
While the download behind "Download CSV" runs, the link SHALL show the sign that "Sign of a running request" of `user-interface` describes, counted from the press, and the rest of the page SHALL stay usable. The sign SHALL belong to the same gathering and the same organizer as the download and SHALL show again after a return to the overview.

#### Scenario: Page stays usable
- **WHEN** the download has run for more than 1 second and the organizer enters a search
- **THEN** the search filters the rows, the spinner stands in place of the icon of "Download CSV" and its label stays

#### Scenario: Return while the download runs
- **WHEN** the download has run for more than 1 second, the organizer opens another page and comes back before the server answers
- **THEN** "Download CSV" shows the spinner at once, a press starts no second request, and the spinner goes once the browser has saved the file

### Requirement: Running download of the calendar file
While the download behind "Add to calendar", in German "In Kalender eintragen", runs, a second press SHALL start nothing, the button SHALL show the sign that "Sign of a running request" of `user-interface` describes, and the rest of the page SHALL stay usable. Lock, sign and failure SHALL stay with the button when the page moves it to another place. They SHALL not carry over to another personal link that is opened in the same tab, and SHALL show again after a return to the first link.

#### Scenario: Two presses
- **WHEN** a member presses "Add to calendar" twice before the server answers
- **THEN** exactly one request for the calendar file goes out, the browser saves one file and the button keeps the focus

#### Scenario: Button moves during the download
- **WHEN** a member presses "Add to calendar" on the page of a project, presses "Change response", in German "Antwort ändern", before the server answers and presses "Add to calendar" again
- **THEN** exactly one request for the calendar file goes out and the button is locked until it has ended

#### Scenario: Another personal link during the download
- **WHEN** a member presses "Add to calendar" on the page of an invitation, opens another personal link in the same tab before the server answers and presses "Add to calendar" there
- **THEN** the button is not locked before that press, and a request for the calendar file of the second link goes out

#### Scenario: Return to the first personal link
- **WHEN** a member presses "Add to calendar", opens another personal link in the same tab, returns to the first link before the server answers and presses "Add to calendar" again
- **THEN** the button is locked before that press, and exactly one request for the calendar file of the first link goes out

### Requirement: Notice after resending from the overview
After "Send invitation", in German "Einladung senden", or "Send cancellation", in German "Absage senden", in a row of the overview has succeeded, the question SHALL close and a notice SHALL stand in that row and take the focus. After "Send invitation" it SHALL read "New link resent to {name}.", in German "Neuen Link an {name} gesendet.", with the first name of the member. It SHALL go when the row leaves the list or offers the button again.

#### Scenario: Invitation resent
- **WHEN** an organizer confirms "Send invitation" for the row of Emil Petersen at an open gathering and the server accepts
- **THEN** the row shows "New link resent to Emil.", the notice has the focus and "Send invitation" is gone

#### Scenario: New mail fails too
- **WHEN** the notice stands and the overview loads again with the mail of that row failed
- **THEN** the row shows "mail failed", in German "Mail gescheitert", with the button to resend and no notice of success

### Requirement: Notice after resending a cancellation from the overview
After a resent cancellation, which carries no link, the notice in the row SHALL read "Cancellation resent to {name}.", in German "Absage erneut an {name} gesendet.", with the first name of the member.

#### Scenario: Cancellation resent
- **WHEN** an organizer confirms "Send cancellation" for the row of Emil Petersen at a cancelled gathering and the server accepts
- **THEN** the row shows "Cancellation resent to Emil." and the notice has the focus

### Requirement: Kept overview behind a skeleton or a failure
A skeleton or a failure in place of the overview SHALL not reset its search, its filters, "Sort by", "Group by" or the open or closed state of "More filters". "Return to the overview" SHALL also hold when the overview first shows a skeleton or a failure on that return.

#### Scenario: Skeleton on the return
- **WHEN** an organizer searches the overview for "Becker" and turns on "Accepted", in German "Zusagen", opens a member from the list, returns, and the overview shows its skeleton before its data
- **THEN** the search field reads "Becker" and "Accepted" is on once the data are there

#### Scenario: Failure on the return
- **WHEN** the overview fails on that return and the organizer presses "Try again", in German "Erneut versuchen", which succeeds
- **THEN** the search field reads "Becker" and "Accepted" is on

### Requirement: Closed gathering without invitations
The responses of a cancelled or ended gathering without invitations, or with all invited members taken out, SHALL be the one muted sentence "Nobody is at this gathering.", in German "Niemand ist an diesem Treffen.", without summary, staffing, search, filters, sorting, count, button that resets and link to download. Once that is known, the section "Invitations" or "At this gathering" SHALL be left out, unless it shows a message after an action or the question before a cancellation is open.

#### Scenario: Cancelled without invitations
- **WHEN** an organizer opens the overview of a cancelled gathering without invitations while the ensemble has sections
- **THEN** the page shows "Nobody is at this gathering." once, neither "Nobody matches the filters." nor "Reset search and filters", no search field, no "Sort by", no "Download CSV" and no heading "Invitations", and "Delete gathering" stays

#### Scenario: Ended without invitations in a project
- **WHEN** an organizer opens the overview of an ended gathering in a project without invitations
- **THEN** the page shows "Nobody is at this gathering." and no heading "At this gathering"

#### Scenario: Everyone taken out before the cancellation
- **WHEN** an organizer takes every invited member off an upcoming gathering in a project, cancels it and opens its overview
- **THEN** the page shows "Nobody is at this gathering." once, neither "Nobody was invited." nor "Taken out", and no heading "At this gathering"

#### Scenario: Everyone taken out before the end
- **WHEN** an organizer opens the overview of an ended gathering in a project whose invited members were all taken out before it ended
- **THEN** the page shows "Nobody is at this gathering." once, neither "Nobody was invited." nor "Taken out", and no heading "At this gathering"

#### Scenario: Cancelled a moment ago
- **WHEN** an organizer confirms the question before the cancellation of a gathering without invitations
- **THEN** the page shows "Nobody is at this gathering.", the section "Nobody invited yet", in German "Noch niemand eingeladen", is gone and the focus is on "Cancelled", in German "Abgesagt", in the head of the overview

#### Scenario: Message after an action
- **WHEN** an organizer arrives from an action whose message stands in the section "Invitations" and the gathering was cancelled without invitations meanwhile
- **THEN** the section shows the message

#### Scenario: Closed gathering with invitations
- **WHEN** an organizer opens the overview of a cancelled gathering with one invitation
- **THEN** the page shows summary, search, filters, the row, "Download CSV" and the section "Invitations"

### Requirement: Label and select of sorting and grouping
On the overview, "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", SHALL each form a pair of a label and its select. The select SHALL stand right of its label on the same line while both fit on one line.

#### Scenario: Room for one pair with text at 200 %
- **WHEN** an organizer with the client in English opens the overview at 390 px with the text enlarged to 200 % and "Name" chosen in "Sort by" and "Section" in "Group by"
- **THEN** the select of "Sort by" stands right of its label, because both fit on one line, and the select of "Group by" stands below its label, because they do not

### Requirement: Arrangement of the pairs of sorting and grouping
On a page narrower than 34rem the pairs of "Sort by" and "Group by" SHALL stand below each other, "Sort by" first and "Group by" 1rem below it, and selects that stand right of their labels SHALL start at the same left edge where each line has room for the wider of the two labels and the select of the line. On a wider page both pairs SHALL share one line while they fit.

#### Scenario: Phone in portrait format
- **WHEN** an organizer opens the overview at 320 px and at 390 px with text at 100 %, once with the client in English and once in German
- **THEN** "Sort by" stands on the first line with its select right of it, "Group by" 1rem below it on the second line with its select right of it, and both selects have the same left edge within 1 px

#### Scenario: Other choice on a phone
- **WHEN** an organizer at 390 px chooses "Arrival", in German "Anreise", in "Sort by" and "Nothing", in German "Nichts", in "Group by"
- **THEN** each select stays right of its label and both selects have the same left edge within 1 px

#### Scenario: Wide page
- **WHEN** an organizer opens the overview at 1280 px with text at 100 %, once with the client in English and once in German
- **THEN** the label "Sort by", its select, the label "Group by" and its select stand on one line in this order

### Requirement: Select below its label without enough room
Where a label "Sort by" or "Group by" and its select do not fit on one line, the select SHALL stand directly below its own label, and both SHALL start at the left edge of the pair. With text up to 200 % label and select SHALL be complete. With larger text a label wider than the page SHALL wrap, and a select MAY shorten its value. Neither SHALL reach beyond the edge of the page.

#### Scenario: Text at 200 % on a phone
- **WHEN** an organizer with the client in German opens the overview at 320 px and at 390 px with the text enlarged to 200 %
- **THEN** from top to bottom the page shows "Sort by", in German "Sortieren nach", its select, "Group by", in German "Gruppieren nach", and its select, all four have the same left edge within 1 px, none is cut off, none reaches beyond the edge of the page and at 390 px the page scrolls only vertically

#### Scenario: Label wider than the page
- **WHEN** an organizer with the client in German opens the overview at 320 px with the text enlarged to 250 % and to 300 %
- **THEN** the labels "Sort by", in German "Sortieren nach", and "Group by", in German "Gruppieren nach", wrap and are complete, and no label and no select reaches beyond the edge of the page

### Requirement: Skeleton of sorting and grouping
The skeleton of the overview SHALL show the bars for "Sort by" and "Group by" and their selects in two pairs, below each other on a page narrower than 34rem and on one line on a wider page. On a page narrower than 34rem the bars of the selects SHALL stand where the selects with the choices of the first visit replace them, in every text size, if the ensemble had sections when this browser last showed an overview and has some now, or had none and has none.

#### Scenario: Skeleton on a phone and on a wide page
- **WHEN** the skeleton of the responses shows at 390 px and at 1280 px with text at 100 %
- **THEN** at 390 px the two pairs stand below each other, each with the bar of the select right of the bar of the label and both bars of the selects at the same left edge, and at 1280 px all four bars stand on one line

#### Scenario: Overview replaces its skeleton on a phone
- **WHEN** the overview of an ensemble with sections, which this browser has shown before, replaces its skeleton at 390 px with text at 100 % and at 200 %, each once with the client in English and once in German
- **THEN** both selects start at the left edge of their bars and at the same height below the first label, each within 1 px

### Requirement: Question before an invitation to one member
"Send invitation" SHALL open the question "Send invitation to {name}?", in German "Einladung an {name} senden?", in a row of the overview and on the page of one invitation. Its description SHALL read "{name} gets a mail with the invitation to {title}.", in German "{name} bekommt eine Mail mit der Einladung zum Treffen {title}.". `{name}` SHALL be the first and the last name. Only the confirming button SHALL send the invitation.

#### Scenario: Question in a row
- **WHEN** an organizer presses "Send invitation" in the row of Emil Petersen, whose link is revoked, on the overview of the open gathering "Probe"
- **THEN** no request goes out and the question "Send invitation to Emil Petersen?" shows "Emil Petersen gets a mail with the invitation to Probe." and the buttons "Back" and "Send invitation"

#### Scenario: Confirm on the page of an invitation
- **WHEN** an organizer confirms the question of "Send invitation" on the page of the invitation of Clara Grün
- **THEN** `POST /api/invitations/{id}/resend` goes out once, the question closes, the page shows "New link resent to Clara." and "Send invitation" has the focus

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and the link of the member stays as it is

### Requirement: Old link in the question before an invitation
While the invitation is notified and its link works, the description of the question before an invitation SHALL go on with "The mail holds a new link. The old link stops working then.", in German "Die Mail enthält einen neuen Link. Der alte Link funktioniert dann nicht mehr.". Without a working link it SHALL say nothing about a link.

#### Scenario: Link works
- **WHEN** an organizer presses "Send invitation" in the row of Emil Petersen, whose mail failed and whose link works, on the overview of "Probe"
- **THEN** the description reads "Emil Petersen gets a mail with the invitation to Probe. The mail holds a new link. The old link stops working then."

#### Scenario: Link revoked
- **WHEN** an organizer presses "Send invitation" for a member whose link is revoked
- **THEN** the description says nothing about a link

#### Scenario: Not notified
- **WHEN** an organizer presses "Send invitation" on the page of an invitation that is not notified
- **THEN** the description says nothing about a link

### Requirement: Question before a cancellation to one member
"Send cancellation" in a row of the overview SHALL open the question "Send cancellation to {name}?", in German "Absage an {name} senden?", with the description "{name} gets a mail with the cancellation of {title}.", in German "{name} bekommt eine Mail mit der Absage des Treffens {title}.". The description SHALL say nothing about a link, because the link stays as it is. Only the confirming button SHALL send the cancellation.

#### Scenario: Question
- **WHEN** an organizer presses "Send cancellation" in the row of Emil Petersen, whose link works, on the overview of the cancelled gathering "Probe"
- **THEN** no request goes out and the question "Send cancellation to Emil Petersen?" shows "Emil Petersen gets a mail with the cancellation of Probe." and the buttons "Back" and "Send cancellation"

#### Scenario: Confirm
- **WHEN** the organizer presses "Send cancellation" in the question
- **THEN** `POST /api/invitations/{id}/cancellation-mail` goes out once and the question closes

### Requirement: Region of the notice after resending
The notice of "Notice after resending from the overview" SHALL stand in a region with `role="status"` that exists before the question opens.

#### Scenario: Announcement
- **WHEN** an organizer confirms "Send invitation" for a row and the server accepts
- **THEN** the region that stood in the row before the press holds the notice, and a screen reader announces it

### Requirement: Reload of the overview after resending
After the server has accepted a resend from a row of the overview, the question SHALL close and the notice SHALL take the focus without waiting until the overview has loaded again. When the loaded overview reports the new mail as failed while the notice has the focus, the button that replaces the notice SHALL take the focus. When the loaded overview moves the row to another group while the notice has the focus, the notice SHALL keep it there.

#### Scenario: Overview still loads
- **WHEN** the server accepts a resend from a row and the overview then takes long to load again
- **THEN** the question is closed and the notice has the focus while the overview still loads

#### Scenario: Button replaces the notice
- **WHEN** the notice has the focus and the overview loads again with the mail of that row failed
- **THEN** the notice is gone and the button to resend has the focus

#### Scenario: Row moves to another group
- **WHEN** the notice has the focus, the list is grouped by status and the overview loads again with a new status of that member
- **THEN** the row stands in the group of the new status and its notice has the focus

### Requirement: Last state on the response page
When the data of the response page fail to load again, the warning about the last state of `user-interface` SHALL stand above the first section. The same text SHALL stand below "Save response", in German "Antwort speichern", and below "Save decline", in German "Absage speichern", as an `Alert` of the kind warning without a button and without a live role, because the upper one is out of sight while somebody fills in the form.

#### Scenario: Reload fails during an answer
- **WHEN** a member has chosen Yes and entered a comment, the page loads again and the server does not answer
- **THEN** the choice and the comment stay, "The server did not answer. You see the last state." stands above the first section with "Try again" and below "Save response" without a button, and the focus stays in the comment

#### Scenario: Later load works
- **WHEN** a later load of the page works
- **THEN** both texts are gone and the choice and the comment stay

#### Scenario: Reload fails after a save
- **WHEN** a member saves a response and the page then fails to load again
- **THEN** the page shows the saved response, and the warning stands above the first section

### Requirement: Link that stops while the response page shows
When a reload of the response page answers that the link is not valid, the page of an invalid link SHALL open, also while the form holds input, because the response could not be saved any more.

#### Scenario: Link replaced during an answer
- **WHEN** a member has entered a comment, the page loads again and the server knows the link neither for a gathering nor for a project
- **THEN** the page shows "This link is not valid", in German "Dieser Link ist nicht gültig"

### Requirement: Mail from a row to a member who no longer stands at the gathering
When the server answers "Send invitation" or "Send cancellation" from a row of the overview with status 404, the overview SHALL load again behind the open question. The question SHALL read "This member no longer stands at this gathering.", in German "Dieses Mitglied steht nicht mehr an diesem Treffen.", without a link. When the row is gone as the question closes, the focus SHALL go to the main heading. When the gathering is gone too, the page for a missing record SHALL open.

#### Scenario: Member taken out meanwhile
- **WHEN** an organizer confirms "Send invitation" for the row of Clara, whom another organizer took out meanwhile, and the server answers with status 404
- **THEN** the question stays open with the text and without a link, and the row of Clara is gone behind it

#### Scenario: Back after the row is gone
- **WHEN** the organizer then presses "Back"
- **THEN** the question closes, the page shows no text about Clara and the main heading has the focus

#### Scenario: Gathering deleted meanwhile
- **WHEN** an organizer confirms "Send invitation" in a row and the gathering was deleted meanwhile
- **THEN** the page for a missing record opens and reads "Perhaps the gathering was deleted."

### Requirement: Language of a mark in the calendar file
The word before marked places in `LOCATION` SHALL be in the stored language of the member who downloads the file or gets the mail with it.

#### Scenario: Member who reads German
- **WHEN** a member whose stored language is German downloads the file of a gathering at "Hannover" and "Celle" with marked places, in a browser set to English
- **THEN** `LOCATION` holds the text for "Probably Hannover\, Celle" in the language of the member, in German "Voraussichtlich Hannover\, Celle"

#### Scenario: File of a mail and of the page
- **WHEN** the same member gets the invitation mail and downloads the file from the response page without a change in between
- **THEN** both files are equal

### Requirement: Members left to invite in the overview
The field `leftToInvite` of `GET /api/gatherings/{id}/overview` SHALL count the active members who have no row in that overview. A member who is taken out at the gathering has no row. The count SHALL follow the same rule for every gathering, also for one in a project and for a cancelled or ended one.

#### Scenario: Some members left
- **WHEN** 2 of 3 active members are invited to a gathering in no project, an inactive member is not invited and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Nobody left
- **WHEN** every active member is invited to a gathering, an inactive member is not and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 0`

#### Scenario: Invited member who is inactive
- **WHEN** a gathering has invitations of one active and one inactive member, one more active member is not invited and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Member taken out
- **WHEN** a member is taken out at a gathering, every other active member has a row and an organizer reads the overview
- **THEN** the answer carries `"leftToInvite": 1`

#### Scenario: Gathering without invitations
- **WHEN** a gathering has no invitation, the instance has 3 active members and an organizer reads the overview
- **THEN** the answer carries no row and `"leftToInvite": 3`

### Requirement: Recipients in the rows of the overview
Each row of `GET /api/gatherings/{id}/overview` SHALL carry `remindable` and `notifiable`. `remindable` SHALL be true exactly when the member is a recipient of the reminder of the gathering at the moment of the read, and `notifiable` exactly when the member is a recipient of "Notify line-up", in German "Mitwirkende benachrichtigen". While Adunata refuses that mail for the gathering, its field SHALL be false in every row.

#### Scenario: Pending members outside of a project
- **WHEN** an open gathering in no project has pending notified invitations of an active member, of an inactive member and of an active member with a revoked link, and an accepted one, and an organizer reads the overview
- **THEN** the rows of the first two carry `"remindable": true`, the other two carry `"remindable": false` and every row carries `"notifiable": false`

#### Scenario: Pending members in a project
- **WHEN** an open gathering in a project has pending notified invitations of an active and of an inactive member and invitations that are not notified of an active and of an inactive member, and an organizer reads the overview
- **THEN** only the active notified member carries `"remindable": true` and only the active member who is not notified carries `"notifiable": true`

#### Scenario: Answer without a notification
- **WHEN** an organizer saved a response for an active member whose invitation is not notified and reads the overview of the open gathering
- **THEN** the row carries `"notifiable": true` and `"remindable": false`

#### Scenario: Deadline passed or gathering begun
- **WHEN** the deadline of a gathering has passed or the gathering has begun, it has not ended, it has one pending notified member and one active member who is not notified, and an organizer reads the overview
- **THEN** no row carries `"remindable": true` and the member who is not notified carries `"notifiable": true`

#### Scenario: Cancelled or ended gathering
- **WHEN** an organizer reads the overview of a cancelled gathering and of an ended one, each with a pending notified member and an active member who is not notified
- **THEN** every row carries `"remindable": false` and `"notifiable": false`

### Requirement: Requests of the page of a gathering
The page of a gathering SHALL request neither `GET /api/members` nor `GET /api/gatherings/{id}/invitations`. Whether nobody is invited yet, whether an active member is left to invite, and who is reminded or notified SHALL come from `GET /api/gatherings/{id}/overview`.

#### Scenario: Gathering in no project
- **WHEN** an organizer opens an open gathering in no project to which 2 of 3 active members are invited
- **THEN** the section "Invitations", in German "Einladungen", shows "Invite more members", in German "Weitere Mitglieder einladen", and the page has sent neither `GET /api/members` nor `GET /api/gatherings/{id}/invitations`

#### Scenario: Gathering in a project
- **WHEN** an organizer opens an open gathering in a project whose overview has no row
- **THEN** the page shows "Nobody at this gathering yet", in German "Noch niemand an diesem Treffen", and has sent neither of the two requests

#### Scenario: Counts from the flags
- **WHEN** the overview of an open gathering carries `"remindable": true` in two rows and `"notifiable": true` in one
- **THEN** the summary shows "Remind 2 members", in German "2 Mitglieder erinnern", and "Notify line-up (1)", in German "Mitwirkende benachrichtigen (1)"

### Requirement: Load of the overview after a send of invitations
After a successful send of invitations the page of the gathering SHALL load the overview again before it appears, within the 1 second that "One step for a fast page" of `user-interface` gives every page. After the send Adunata SHALL request the overview only once.

#### Scenario: Responses after a send
- **WHEN** an organizer invites a member and the overview answers less than 1 second after the send
- **THEN** the page to invite stays until the answer is there, and the page of the gathering appears with the row of the member

#### Scenario: Slow overview after a send
- **WHEN** an organizer invites a member and the overview has no answer after 1 second
- **THEN** the page of the gathering appears, the request for the overview keeps running and no second one goes out, and no request for the invitations goes out

### Requirement: Page of a gathering after a send of invitations
After a successful send of invitations the page of the gathering SHALL treat the members of the send as invited until the overview has loaded again, also when the organizer leaves the page meanwhile and comes back. It SHALL count each of them only once, also when the overview loaded during or after the send.

#### Scenario: Page opened again after a failed reload
- **WHEN** an organizer invites every active member to a gathering without invitations, the overview fails to load again and the organizer opens the gathering list and then the gathering again, where the overview fails once more
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and not "Nobody invited yet", in German "Noch niemand eingeladen"

#### Scenario: First invitations
- **WHEN** an organizer invites one of three active members to a gathering without invitations and the overview has not loaded again yet
- **THEN** the page shows "One member invited.", in German "Ein Mitglied eingeladen.", and "Invite more members", in German "Weitere Mitglieder einladen", and not "Nobody invited yet", in German "Noch niemand eingeladen"

#### Scenario: Last members invited
- **WHEN** an organizer invites every member who was left and the overview has not loaded again yet
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link to invite

#### Scenario: Overview from after the send
- **WHEN** an organizer invites two of three active members to a gathering without invitations, the overview loads after the server has saved the invitations and before the page to invite has the answer, and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members", in German "Weitere Mitglieder einladen", and not "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen."

#### Scenario: Overview read during the send
- **WHEN** an organizer invites every member who was left, the server reads the overview for a link that the pointer rests on before it saves the invitations, and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen.", and no link to invite

#### Scenario: Member added during the choice
- **WHEN** an organizer has the choice open with two members left, another organizer adds an active member, the overview loads with `"leftToInvite": 3`, the first organizer invites the two and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members", in German "Weitere Mitglieder einladen", and not "Every active member is invited.", in German "Alle aktiven Mitglieder sind eingeladen."

#### Scenario: Member added before the choice
- **WHEN** the overview loaded with `"leftToInvite": 2`, another organizer adds an active member, the choice then offers three members, an organizer invites two of them and the reload after the send has no answer yet
- **THEN** the page shows "Invite more members" and not "Every active member is invited."

#### Scenario: Namesake invited during the choice
- **WHEN** the choice offers two members of the same name, another organizer invites one of them, the overview loads with `"leftToInvite": 1`, the first organizer invites both and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Namesake invited before
- **WHEN** an organizer invites every member who was left, one of them has the same name as a member invited before, and the reload after the send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Second send to a namesake
- **WHEN** two active members with the same name are left, an organizer invites one of them, the overview loads with the row of that member, the organizer invites the other one before the invitations have loaded again, and the reload of the overview after the second send has no answer yet
- **THEN** the page shows "Every active member is invited." and no link to invite

#### Scenario: Send that invites nobody
- **WHEN** an organizer sends invitations to one member for a gathering without invitations, the server answers that it invited nobody because the member is inactive or invited already, and the overview has not loaded again yet
- **THEN** the page of the gathering shows the section "Invitations" while it loads and says neither "Nobody invited yet" nor "Every active member is invited." nor offers to invite

### Requirement: Reminder after a resend that renews a link
After an organizer has sent an invitation again to a pending member whose link was revoked, from the page of the gathering or from the page of the invitation, the page of the gathering SHALL count the member for the reminder if the reminder reaches the member, also when the overview fails to load again.

#### Scenario: Overview fails after the resend
- **WHEN** an open gathering in no project has one pending member with a revoked link, an organizer sends the invitation again and the overview fails to load again
- **THEN** the summary shows "Remind one member", in German "Ein Mitglied erinnern"

#### Scenario: Inactive member in a project
- **WHEN** that member is inactive and the gathering lies in a project
- **THEN** the summary offers no reminder

#### Scenario: Resend from the page of the invitation
- **WHEN** an open gathering in no project has one pending member with a revoked link, an organizer sends the invitation again from the page of the invitation, the overview fails to load again and the organizer opens the page of the gathering
- **THEN** the summary shows "Remind one member"

### Requirement: Counts after a change on another page
After a change on another page that decides who is reminded or left to invite, the page of the gathering SHALL count with that change until the overview has loaded again. This holds for a revoked link, a saved gathering and a member who is active from now on.

#### Scenario: Link revoked
- **WHEN** an open gathering has one pending member with an active link, an organizer revokes the link, the overview fails to load again and the organizer opens the page of the gathering
- **THEN** the summary offers no reminder

#### Scenario: Deadline extended
- **WHEN** the deadline of a gathering in no project has passed, one notified member with an active link is pending, an organizer moves the deadline into the future and the overview fails to load again
- **THEN** the summary shows "Remind one member"

#### Scenario: Member added
- **WHEN** every active member is invited to an open gathering in no project, an organizer who has opened its page adds an active member, returns to the page and the overview fails to load again
- **THEN** the page shows "Invite more members" and not "Every active member is invited."

### Requirement: Button to remind members after a return during the send
While the reminders of a gathering are being sent, the button "Remind {count} members", in German "{count} Mitglieder erinnern", on the page of that gathering SHALL stay locked when the organizer leaves the page and comes back without a reload. It SHALL then show the sign that "Sign of a running request" of `user-interface` describes, counted from the press in the dialog. Once the send has ended, the button SHALL be enabled again. The running send SHALL lock no button of another gathering.

#### Scenario: Page left during the send
- **WHEN** an organizer presses "Send reminders" in the dialog, goes back and then forward in the browser before the server answers and presses "Remind 2 members"
- **THEN** the button has `aria-disabled="true"`, no dialog opens and the server has received exactly one `POST /api/gatherings/{id}/reminders`

#### Scenario: Send ends after the return
- **WHEN** the organizer has come back during the send, the server then answers with status 201 or 500 and 2 members can still be reminded
- **THEN** "Remind 2 members" is enabled and a press on it opens the dialog without an error

#### Scenario: Another gathering during the send
- **WHEN** an organizer sends the reminders of one gathering and opens the page of another gathering with 2 members to remind before the server answers
- **THEN** "Remind 2 members" is enabled there

### Requirement: Skeleton of the response page
The skeleton of the response page SHALL show two cards. The first SHALL hold the place, the title and the day strip, the second the question and its three answers. Calendar and attendees SHALL have no skeleton, because not every gathering has them. What stands below a line that only the answer tells MAY move when the answer arrives.

#### Scenario: Two cards
- **WHEN** the skeleton of the response page shows
- **THEN** it holds exactly two cards, the first with a bar for the place, one for the title and one for the day strip, the second with a bar for the question and three for the answers

#### Scenario: Open gathering without further lines
- **WHEN** the skeleton shows at 1280 px and at 390 px and the answer is an open gathering without times, project, description, deadline and stored response whose place, title and question take one line each
- **THEN** place, title, day strip, question and answers have the same top edge before and after, within 1 px

#### Scenario: Description and calendar
- **WHEN** the answer is a gathering with a description, a calendar file and attendees
- **THEN** place, title and day strip stay within 1 px, and the description, the calendar and the attendees appear with the answer

### Requirement: Data of the page of one invitation
The gathering and its overview SHALL be critical for the page of one invitation. The line-up at the gathering SHALL be secondary, and only an open gathering in a project SHALL need it. The requests for all three SHALL go out together. While the line-up is missing, the place of the section "This gathering", in German "Dieses Treffen", SHALL show nothing, not even a skeleton, as "States of an area" of `user-interface` requires.

#### Scenario: Requests start together
- **WHEN** an organizer opens the page of an invitation and no request has an answer yet
- **THEN** the requests for the gathering, the overview and the line-up have gone out

#### Scenario: Line-up is missing
- **WHEN** the gathering is in a project, and the gathering and the overview have their answers and the line-up has none after 1 second
- **THEN** the page shows the response and "Personal link", in German "Persönlicher Link", without a skeleton and without the section "This gathering"
- **AND** once the line-up answers with the member, the section shows and the focus stays where it was

#### Scenario: Gathering in no project
- **WHEN** the gathering is in no project and only the line-up has no answer
- **THEN** the page appears without waiting for the line-up

#### Scenario: Overview fails
- **WHEN** the overview fails as the page opens
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht"

### Requirement: Skeleton of the page of one invitation
While the gathering or the overview is missing after 1 second, the page SHALL show a skeleton of the title, the days and the state of the response below it, the card of the response and the card of the link. The section "This gathering", in German "Dieses Treffen", SHALL have no place in it. What stands below the choice of a response MAY move, because the response decides which fields follow.

#### Scenario: Overview is missing
- **WHEN** an organizer opens the page of an invitation at an open gathering and the overview has no answer after 1 second, at 1280 px and at 390 px
- **THEN** the main area shows the skeleton with both cards and nothing for "This gathering"
- **AND** once the overview answers, a title of one line, the days, the state of the response and the card of the response have the same top edge as before, within 1 px

### Requirement: Card of the link in the skeleton of one invitation
The skeleton of the page of one invitation SHALL leave out the card of the link when the client already knows from the gathering list that the gathering is cancelled or has ended. Otherwise it SHALL show the card.

#### Scenario: Cancelled gathering from the list
- **WHEN** the client holds the gathering list, the gathering is cancelled and the skeleton shows
- **THEN** it holds no card of the link

#### Scenario: Direct visit
- **WHEN** an organizer opens the address of an invitation directly and the skeleton shows
- **THEN** it holds the card of the link, and no request for the gathering list went out for it
