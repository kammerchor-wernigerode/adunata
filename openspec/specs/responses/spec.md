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
A member who accepts or accepts tentatively SHALL be able to state when they arrive and when they leave, in steps of 30 minutes within the span of the gathering. Without a stated period Adunata SHALL treat the member as present for the whole gathering. Adunata SHALL show these times in the time zone of the instance, which the operator configures.

#### Scenario: Times in the time zone of the instance
- **WHEN** the instance runs in the time zone Europe/Berlin and a member arrives on 14 March 2027 at 18:00 local time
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
- **THEN** the field for the number of beds and the field for free seats both carry the attribute `required`, and leaving one empty shows the form's own message for that field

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
- **WHEN** today is 6 March 2027, the gathering has the first day 14 March 2027 and a deadline of 7 days and a member changes the response to accepted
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
Adunata SHALL delete comments 30 days and whole responses 365 days after the last day of a gathering. The operator SHALL be able to set each period in days or to keep the data. When the period for whole responses ends, Adunata SHALL delete the invitations of the gathering together with their responses and keep the gathering.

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
While the first day of a gathering has not begun in the time zone of the instance, the gathering is not cancelled and at least one invitation is pending with an active link, the summary of the overview SHALL offer a button that names the number of these members, "Remind N members", in German "N Mitglieder erinnern". The overview SHALL take whether the gathering has begun from the server, not from the clock of the browser.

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
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART;VALUE=DATE`, `DTEND;VALUE=DATE`, `SUMMARY`, `LOCATION`, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`. `LOCATION` SHALL hold every place in order, joined by a comma and a space, and escaped like every text of the file.

#### Scenario: Gathering over three days
- **WHEN** a member downloads the file of "Rehearsal weekend" at the places "Music academy" and "Town hall Springfield" from 12 to 14 March 2027 with the description "Please bring your scores." and "We start with dinner." on two lines
- **THEN** the file holds `DTSTART;VALUE=DATE:20270312`, `DTEND;VALUE=DATE:20270315`, `SUMMARY:Rehearsal weekend`, `LOCATION:Music academy\, Town hall Springfield`, `DESCRIPTION:Please bring your scores.\nWe start with dinner.`, `STATUS:CONFIRMED` and `TRANSP:OPAQUE`, each line ends with CRLF and the file holds no `METHOD`, `URL` or `ATTENDEE`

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

### Requirement: Overview as a CSV file
Adunata SHALL let an organizer download the overview of a gathering as a CSV file. The file SHALL hold a heading row and one row per invitation of the gathering, in the order of the overview, whatever status filter the page shows. It SHALL hold no row of totals. Without an organizer session the download SHALL fail with 401, and for an unknown gathering with 404.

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

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, section, status, arrival, departure, beds needed, beds offered, free seats, seats needed and comment, in this order, also while the ensemble has no section. Each cell SHALL hold one plain value. The section cell SHALL hold the name of the section of the member and be empty for a member without one. Grouping on the page SHALL not change the order of the rows in the file.

#### Scenario: Member needs beds
- **WHEN** Anna Becker of the section "Alto" accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Alto,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan`

#### Scenario: Pending invitation
- **WHEN** a member has not answered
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

### Requirement: Times and counts in the CSV file
Arrival and departure SHALL be wall-clock times of the instance in the form `YYYY-MM-DD HH:MM` in every language, and empty when the member stated none. Beds needed and beds offered SHALL be whole numbers, and empty when the response neither needs nor offers beds. Seats needed SHALL hold `1` for a member who looks for a ride and be empty otherwise.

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
The overview SHALL offer a link that downloads the file in the language of the interface, also for a cancelled or ended gathering. Next to it the page SHALL show, without hover or click, the notice "The file holds personal data. Adunata does not delete it, so delete it once you no longer need it.", in German "Die Datei enthält personenbezogene Daten. Adunata löscht sie nicht, also lösche sie, sobald du sie nicht mehr brauchst." The link SHALL be a shadcn component.

#### Scenario: Link and notice
- **WHEN** an organizer with an English interface opens the overview of a gathering
- **THEN** the page shows the link "Download CSV" and the English notice next to it

#### Scenario: German interface
- **WHEN** an organizer with a German interface opens the overview
- **THEN** the page shows the link "Download CSV", in German "CSV herunterladen", its address names the language `de`, and the German notice is next to it

#### Scenario: Closed gathering
- **WHEN** the gathering is cancelled or has ended
- **THEN** the overview still shows the link and the notice

### Requirement: Decline after the deadline
Once the deadline for responses has passed and the first day has not begun, the personal link SHALL report the state `deadlinePassed`. The page SHALL show the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the last day to answer, the stored response in a paragraph of its own, the attendees and a button "I decline", in German "Ich sage ab", with no choice made. The button SHALL reveal the optional comment and "Save decline", in German "Absage speichern".

#### Scenario: Open the link after the deadline
- **WHEN** today is 7 March 2027 and a member who accepted opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** the page shows the heading "The deadline has passed", in German "Die Frist ist abgelaufen", the acceptance in a paragraph of its own, the attendees and the button "I decline", in German "Ich sage ab", and no choice group

#### Scenario: Late decline
- **WHEN** the deadline has passed, the gathering has not begun and a member presses "I decline", in German "Ich sage ab", enters the comment "Krank" and presses "Save decline", in German "Absage speichern"
- **THEN** Adunata stores the status declined with the comment and the change by the member

#### Scenario: Confirmation of a late decline
- **WHEN** a member saves a decline after the deadline
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", and a list of the saved values, without the sentence on how long the response can change and without the button "Change response", in German "Antwort ändern"

#### Scenario: Already declined
- **WHEN** the deadline has passed and a member who declined opens the link
- **THEN** the page shows the heading, the last day to answer and "Your response: No", in German "Deine Antwort: Nein", and offers no button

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

### Requirement: Last day to answer on the response page
While the link is open and the gathering has a deadline, the response page SHALL name the last day to answer in the member's language. The page SHALL take the date from the field `lastDayToAnswer` of the gathering on the page, which is null without a deadline.

#### Scenario: Page names the last day
- **WHEN** a member opens the link of a gathering with the first day 14 March 2027 and a deadline of 7 days before 7 March 2027
- **THEN** the page names 6 March 2027 as the last day to answer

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
The form SHALL ask "When are you there?", in German "Wann bist du da?", with the options "The whole time", in German "Die ganze Zeit", and "Only part of the time", in German "Nur zeitweise". "Only part of the time", in German "Nur zeitweise", SHALL show the labelled pairs "Arrival", in German "Anreise", and "Departure", in German "Abreise", each a date picker for the day and a field for the time, and a presence bar as preview. The date picker SHALL offer only the days of the gathering.

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "The whole time", in German "Die ganze Zeit", and saves
- **THEN** the option reads "Friday to Sunday", in German "Freitag bis Sonntag", as its second line and Adunata stores no arrival and no departure

#### Scenario: Long gathering
- **WHEN** a gathering lasts from 5 to 18 July
- **THEN** the second line of "The whole time", in German "Die ganze Zeit", names "5 to July 18", in German "5. bis 18. Juli"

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
A gathering of one day SHALL show only the two time fields, labelled "Arrival", in German "Ankunft", and "Departure", in German "Abfahrt".

#### Scenario: One day
- **WHEN** a member of a gathering of one day chooses "Only part of the time", in German "Nur zeitweise"
- **THEN** the form shows no date picker, and the fields "Arrival", in German "Ankunft", and "Departure", in German "Abfahrt", hold 10:00 and 18:00 as defaults

### Requirement: Stored values the form keeps
Opening and saving a form SHALL not change a stored arrival or departure that the person did not touch. A response with only one stored end SHALL open with "Only part of the time", in German "Nur zeitweise", and the missing end SHALL stay unstated until the person changes it.

#### Scenario: Only an arrival
- **WHEN** a response holds an arrival and no departure and the member saves it without touching the departure
- **THEN** Adunata stores the same arrival and no departure

#### Scenario: Late arrival without a departure
- **WHEN** a response holds an arrival at 16:00 on the last day and no departure and the member saves it
- **THEN** the form reports no wrong order, because an unstated departure means the end of the gathering, and Adunata stores the response

### Requirement: Order of arrival and departure in the form
The form SHALL mark a departure at or before the arrival as invalid with an edge in the error colour and the message "Departure lies before arrival. Choose a later time or a later day.", in German "Die Abreise liegt vor der Anreise. Wähle eine spätere Uhrzeit oder einen späteren Tag.", below it, and hide the preview. The date picker for the departure SHALL disable the days before the day of arrival. A change that moves the day of departure SHALL be announced.

#### Scenario: Departure before arrival
- **WHEN** a member of a gathering of one day chooses arrival 18:00 and departure 15:00
- **THEN** the departure has an edge in the error colour, the field refers to the message "Departure lies before arrival. Choose a later time.", in German "Die Abfahrt liegt vor der Ankunft. Wähle eine spätere Uhrzeit.", which uses the labels of the one-day form, and the preview disappears

#### Scenario: Save with the wrong order
- **WHEN** the member presses "Save response", in German "Antwort speichern", while the departure is invalid
- **THEN** nothing is sent and the focus moves to the departure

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
A link that accepts no response SHALL show a heading and a sentence for its state in the section below the gathering. Cancelled SHALL read "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", and name the browser tab "Cancelled: ", in German "Abgesagt: ", with the title. Begun and ended SHALL each read their own heading, a sentence and the member's own response, if one is stored.

#### Scenario: Cancelled
- **WHEN** a member opens the link of a cancelled gathering
- **THEN** the section reads "This gathering is cancelled", in German "Dieses Treffen ist abgesagt", and "You need to do nothing more.", in German "Du musst nichts weiter tun.", holds no empty paragraph and the browser tab starts with "Cancelled: ", in German "Abgesagt: "

#### Scenario: Ended
- **WHEN** a member who accepted without a car opens the link after the last day
- **THEN** the section reads "The gathering is over", in German "Das Treffen ist vorbei", "Your response can no longer change.", in German "Deine Antwort lässt sich nicht mehr ändern.", and "Your response: Yes, without a car", in German "Deine Antwort: Ja, ohne Auto"

#### Scenario: Begun
- **WHEN** a member opens the link on the first day
- **THEN** the section reads "The gathering has begun", in German "Das Treffen hat begonnen", and says to speak with the people who plan the gathering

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
The overview SHALL show an invitation whose mail failed for good and offer to resend it. The summary SHALL name the number of failed mails, such as "1 mail failed", in German "1 Mail gescheitert", with the sign of a warning.

#### Scenario: Invitation with a failed mail
- **WHEN** the mail of an invitation failed for good
- **THEN** the overview shows the invitation, offers to resend it and the summary reads "1 mail failed", in German "1 Mail gescheitert"

### Requirement: Confirmation before reminders are sent
A click on the remind button SHALL open a dialog that names the number of members, says that each of them receives a new link and that the old link stops working, and offers to confirm or to go back. Adunata SHALL send nothing before the organizer confirms.

#### Scenario: Dialog after the click
- **WHEN** an organizer clicks the remind button
- **THEN** a dialog opens that names the number of members, says that each of them receives a new link and that the old link stops working, and offers to confirm or to go back

#### Scenario: Nothing sent before confirmation
- **WHEN** the dialog is open and the organizer has not confirmed
- **THEN** Adunata sends nothing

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

### Requirement: Head of the overview
The overview SHALL show on the page colour, in this order, the place in italics with month and year, the title as main heading with the action "Edit gathering", in German "Treffen bearbeiten", while the gathering is neither ended nor cancelled, the day strip, the line about the last day to answer and the description. A cancelled gathering SHALL show its day strip with a dashed edge and the line "Cancelled", in German "Abgesagt".

#### Scenario: Open gathering
- **WHEN** an organizer opens the overview of a gathering at Kloster Drübeck in March 2027
- **THEN** the page shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title as `h1`, then the day strip, and no section surrounds them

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
In a narrow container the groups "Sections", in German "Register", "Beds", in German "Betten", and "Car", in German "Auto", SHALL sit in a disclosure "More filters", in German "Weitere Filter", with a visible triangle that names the active filters, such as "(1 active)", in German "(1 aktiv)". In a wide container they SHALL stand open without a head that collapses them.

#### Scenario: Narrow page
- **WHEN** an organizer turns on "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (1 active)", in German "Weitere Filter (1 aktiv)"

#### Scenario: Section chip in a narrow page
- **WHEN** an organizer turns on "Alto" and "Needs beds", in German "Braucht Betten", in a container narrower than 48rem
- **THEN** the disclosure reads "More filters (2 active)", in German "Weitere Filter (2 aktiv)"

### Requirement: View of the overview
The overview SHALL sort its rows by name or by arrival, with a select "Sort by", in German "Sortieren nach", whose options are "Name" and "Arrival", in German "Anreise". Sorting by arrival SHALL put members without an arrival last and break ties by name. When the page opens, sorting by name is chosen. Inside a group the rows SHALL follow "Sort by".

#### Scenario: Sorted by arrival
- **WHEN** an organizer chooses "Arrival" in "Sort by" while one member has no arrival
- **THEN** the rows follow the arrival, members with the same arrival follow by name and the member without an arrival comes last

### Requirement: Grouping of the overview
The select "Group by", in German "Gruppieren nach", SHALL offer "Status", "Section", in German "Register", and "Nothing", in German "Nichts", and offer "Section" only while a section exists. When the page opens, "Status" is chosen.

#### Scenario: Groups
- **WHEN** an organizer opens the overview of a gathering with 5 accepted members
- **THEN** "Group by" shows "Status" and a heading of level 2 reads "Accepted (5)", in German "Zugesagt (5)", above their rows

#### Scenario: Without groups
- **WHEN** the organizer chooses "Nothing", in German "Nichts", in "Group by"
- **THEN** the list shows every row in one list without headings

#### Scenario: No section exists
- **WHEN** an organizer opens the overview while the ensemble has no section
- **THEN** "Group by" offers only "Status" and "Nothing", in German "Nichts"

#### Scenario: Last section disappears
- **WHEN** "Section" is chosen and the overview is fetched again after the last section was deleted
- **THEN** "Group by" shows "Status" and the rows are grouped by status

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
For an invitation whose mail failed or whose link is revoked, the row SHALL show the notice "mail failed", in German "Mail gescheitert", or "link revoked", in German "Link widerrufen", after the sign of a warning, with no alert box, and, while the gathering is neither cancelled nor ended, the button "Resend", in German "Neu senden". When the row lacks the space, the button SHALL move below the notice.

#### Scenario: Revoked link
- **WHEN** the link of a member is revoked and the gathering is open
- **THEN** the row shows the sign of a warning and "link revoked", in German "Link widerrufen", and the button "Resend", in German "Neu senden"

### Requirement: Accessible name of the resend button
The accessible name of the button "Resend" SHALL name the member, such as "Resend mail to Emil Petersen", in German "Mail neu senden an Emil Petersen".

#### Scenario: Failed mail
- **WHEN** the invitation mail of Emil Petersen failed and the gathering is open
- **THEN** his row shows the sign of a warning and "mail failed", in German "Mail gescheitert", and a button with the accessible name "Resend mail to Emil Petersen", in German "Mail neu senden an Emil Petersen"

### Requirement: Outcome of resending from the overview
After the server accepts a resend from a row of the overview, the button SHALL disappear. If the server refuses or fails, the button SHALL stay and an error alert SHALL name the failure.

#### Scenario: Resend accepted
- **WHEN** an organizer resends and the server accepts
- **THEN** the button "Resend", in German "Neu senden", disappears from that row

#### Scenario: Resend refused
- **WHEN** an organizer resends and the server refuses
- **THEN** the button stays and the row shows an error alert

#### Scenario: Closed gathering
- **WHEN** the gathering has ended or is cancelled and a member's mail failed
- **THEN** the row shows the sign of a warning with the notice and no button "Resend", in German "Neu senden"

### Requirement: Gathering without invitations
An overview of an open gathering without invitations SHALL show, instead of summary, search, filters and list, a section "Nobody invited yet", in German "Noch niemand eingeladen", that says each member receives a mail with a personal link and offers to invite all active members or to choose members.

#### Scenario: No invitations
- **WHEN** an organizer opens the overview of an open gathering without invitations and 97 active members
- **THEN** the page shows "Nobody invited yet", in German "Noch niemand eingeladen", a primary button that invites all 97 active members and the choice of members, and no summary

### Requirement: Failures on the overview
A failure to resend, remind, invite or cancel SHALL show as an alert of the kind error.

#### Scenario: Invite fails
- **WHEN** an organizer invites all members and the server fails
- **THEN** an error alert names the failure next to the action

#### Scenario: Cancel fails
- **WHEN** an organizer confirms the cancellation and the server fails
- **THEN** the confirmation stays and an error alert names the failure

### Requirement: Invitation buttons of the overview at enlarged text
The trigger "Choose members to invite", in German "Mitglieder zum Einladen auswählen", and the link "Download CSV", in German "CSV herunterladen", of the overview SHALL wrap their label within the page when the text is enlarged, keep the size of the text and stay at least 44 px high.

#### Scenario: German at 390 px and 200 %
- **WHEN** an organizer with the client in German opens the overview of a gathering at 390 px with the text enlarged to 200 % while at least one active member is not invited
- **THEN** the trigger "Choose members to invite", in German "Mitglieder zum Einladen auswählen", and the link "Download CSV", in German "CSV herunterladen", show their whole label inside the page, each is at least 44 px high and the page scrolls only vertically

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
- **WHEN** an organizer opens the overview at 1280 px and Clara belongs to "Alto"
- **THEN** her row shows "Alto" between her name and her status

#### Scenario: Narrow container with 13 sections
- **WHEN** an organizer opens the overview at 390 px and at 1280 px with the text enlarged to 200 % while the ensemble has 13 sections, and again with 4 sections
- **THEN** every row shows the section of its member, and the page scrolls only vertically

#### Scenario: Grouped by section
- **WHEN** the organizer chooses "Section" in "Group by" and Clara belongs to "Alto"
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
Below its heading the staffing block SHALL show the line "One box for each invited member, in groups of five.", in German "Ein Kästchen für jedes eingeladene Mitglied, in Fünfergruppen.", in the soft text colour, and a legend of the four boxes with the words "Accepted", in German "Zugesagt", "Tentative", in German "Vorläufig", "Declined", in German "Abgesagt", and "Pending", in German "Offen". Screen readers SHALL skip the legend.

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
A box of the staffing block SHALL be 0.625rem wide in a container narrower than 48rem and 0.75rem wide in a wider one. Screen readers SHALL skip the boxes. Each box SHALL reach a contrast of at least 3:1 against the surface behind it in both colour schemes, and in forced colours the boxes SHALL use `CanvasText` and keep their shapes.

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
In a container narrower than 48rem, name and sentence of a row SHALL share a line when both fit, otherwise the sentence SHALL move below the name, and the boxes SHALL stand below them over the whole width. In a container of at least 48rem, name, sentence and boxes SHALL stand in three columns. No name of a section SHALL break inside a word.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px
- **THEN** each row shows name, sentence and boxes side by side in three columns

#### Scenario: Enlarged text
- **WHEN** an organizer opens the overview at 390 px with the text enlarged to 200 % while the ensemble has 13 sections, and again with 4 sections
- **THEN** no section name breaks inside a word and the page scrolls only vertically

### Requirement: Folding the staffing block
In a container narrower than 48rem the staffing block SHALL fold. Its heading SHALL then be a disclosure with a visible triangle and, while folded, name the number of sections next to the heading, such as "13 sections", in German "13 Register", where the row "No section" does not count. Without a remembered choice it SHALL open unfolded with up to 6 sections and folded with more.

#### Scenario: Many sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 13 sections
- **THEN** the block is folded and its heading reads "Staffing", in German "Besetzung", with "13 sections", in German "13 Register"

#### Scenario: Few sections on a phone
- **WHEN** an organizer without a remembered choice opens the overview at 390 px while the ensemble has 4 sections and a member has no section
- **THEN** the block is unfolded

### Requirement: Staffing block in a wide container
In a container of at least 48rem the staffing block SHALL always stand open without a control that folds it. The fold SHALL follow the width of the container while the page is open.

#### Scenario: Wide container
- **WHEN** an organizer opens the overview at 1280 px while the ensemble has 13 sections
- **THEN** the block is open and has no control that folds it

#### Scenario: Width changes
- **WHEN** the block is folded at 390 px and the window widens to 1280 px
- **THEN** the block stands open without a control that folds it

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
