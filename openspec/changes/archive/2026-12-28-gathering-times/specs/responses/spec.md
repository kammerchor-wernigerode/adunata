# Spec Delta

## MODIFIED Requirements

### Requirement: Content of the calendar file
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION`, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`. `LOCATION` SHALL hold every place in order, joined by a comma and a space, and escaped like every text of the file.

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

### Requirement: Dates in the calendar file
For a gathering without times `DTSTART` SHALL be the first day and `DTEND` the day after the last day, both with `VALUE=DATE`.

#### Scenario: Start and end of the entry
- **WHEN** a member downloads the calendar file of a gathering without times
- **THEN** `DTSTART` is the first day and `DTEND` is the day after the last day

### Requirement: Properties left out of the calendar file
The calendar file SHALL hold no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL` or `VALARM`, and nothing of the member. The file of a gathering without times SHALL hold no `VTIMEZONE`.

#### Scenario: No excluded property
- **WHEN** a member downloads the calendar file of a gathering
- **THEN** the file holds no `METHOD`, `ORGANIZER`, `ATTENDEE`, `URL` or `VALARM` and nothing of the member

#### Scenario: Whole days need no time zone
- **WHEN** a member downloads the calendar file of a gathering without times
- **THEN** the file holds no `VTIMEZONE`

### Requirement: Whole gathering or a period
The form SHALL ask "When are you there?", in German "Wann bist du da?", with the options "The whole time", in German "Die ganze Zeit", and "Only part of the time", in German "Nur zeitweise". For a gathering with times the second line of "The whole time" SHALL read as "The whole time of a gathering with times" says.

#### Scenario: Whole gathering
- **WHEN** a member of a gathering from Friday to Sunday keeps "The whole time", in German "Die ganze Zeit", and saves
- **THEN** the option reads "Friday to Sunday", in German "Freitag bis Sonntag", as its second line and Adunata stores no arrival and no departure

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

### Requirement: Period of presence
A member who accepts or accepts tentatively SHALL be able to state when they arrive and when they leave, in steps of 30 minutes within the span of the gathering. The departure SHALL lie after the arrival. Without a stated period Adunata SHALL treat the member as present for the whole gathering. These times SHALL be wall-clock times at the place of the gathering without a time zone, and Adunata SHALL show them unchanged.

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

#### Scenario: Leave at the time of arrival
- **WHEN** a request states the arrival and the departure as 14 March 2027 at 18:00
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and stores nothing

#### Scenario: Stored response with equal times
- **WHEN** a stored response has an arrival and a departure at the same time and the member opens the response page
- **THEN** the page shows both times

#### Scenario: Stored equal times saved again
- **WHEN** a request saves a response whose stored arrival and departure are equal without changing either time
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and keeps the stored response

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

## ADDED Requirements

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
- **WHEN** a member opens the personal link of a gathering without times
- **THEN** the page shows no such line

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
