# Spec Delta

## ADDED Requirements

### Requirement: Times of a gathering
A gathering SHALL have either only its days or a start time on its first day and an end time on its last day, each in whole minutes. Adunata SHALL refuse a gathering with only one of the two times, with status 422 and the error code `timeRequired` on the end that has none.

#### Scenario: Gathering with times
- **WHEN** an organizer creates a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** Adunata stores the gathering with both times

#### Scenario: Gathering without times
- **WHEN** an organizer creates a gathering from 12 to 14 March 2027 without times
- **THEN** Adunata stores the gathering with its days only

#### Scenario: Only a start time
- **WHEN** a request gives the start of a gathering with a time and its end as a day
- **THEN** Adunata refuses it with the error code `timeRequired` on `end` and stores nothing

#### Scenario: Times removed
- **WHEN** an organizer changes a gathering with times and sends start and end as days
- **THEN** Adunata stores the gathering without times

### Requirement: Time zones of a gathering
Each time of a gathering SHALL have a time zone, named as the IANA time zone database names it, such as `Europe/Berlin`. The start and the end MAY have different time zones. Adunata SHALL store the time on the wall and the name of the zone, spelled as the database spells it, and no offset. It SHALL refuse a name it does not know with status 422 and the error code `unknownTimeZone` on that end.

#### Scenario: Two time zones
- **WHEN** an organizer creates a gathering that starts at 08:00 in Europe/Berlin and ends two days later at 21:00 in Europe/Lisbon
- **THEN** Adunata stores each time with its zone

#### Scenario: Unknown time zone
- **WHEN** a request names the time zone `Europe/Wernigerode` for the start
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `start`

#### Scenario: Unknown time zone of the end
- **WHEN** a request names the time zone `Europe/Wernigerode` for the end
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `end`

#### Scenario: Other spelling of a name
- **WHEN** a request names the time zone `europe/berlin`
- **THEN** Adunata stores `Europe/Berlin`, so that the zone counts as the same one everywhere

#### Scenario: Time on the wall stays
- **WHEN** an organizer stores a start at 18:00 in Europe/Berlin and reads the gathering again
- **THEN** the start is 18:00 in Europe/Berlin

### Requirement: Names that stand for a time zone
Adunata SHALL know a time zone only by an IANA name in the form `Area/City`, such as `Europe/Berlin`, where the area is a continent or an ocean, or by `UTC`. A text names a time zone by its city, which other names do not have. `Etc/UTC` SHALL count as `UTC`.

#### Scenario: Name without a city
- **WHEN** a request names the time zone `Etc/GMT+2`, `CET` or `US/Central` for the start
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `start`

### Requirement: End of a gathering after its start
With times the end SHALL be a later moment than the start, compared with the offset of each time in its zone. Adunata SHALL refuse another order with status 422 and the error code `notAfterStart` on `end`. The last day SHALL NOT lie before the first day, whatever the zones.

#### Scenario: Same day and same zone
- **WHEN** a gathering of one day starts at 18:00 and ends at 15:00, both in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Same moment
- **WHEN** a gathering of one day starts and ends at 18:00 in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Earlier digits and later moment
- **WHEN** a gathering of one day starts at 18:00 in Europe/Berlin and ends at 17:30 in Europe/Lisbon
- **THEN** Adunata stores it, because 17:30 in Lisbon is 18:30 in Berlin

#### Scenario: Later digits and earlier moment
- **WHEN** a gathering of one day starts at 18:00 in Europe/Lisbon and ends at 18:30 in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Last day before the first day across the date line
- **WHEN** a gathering starts on 2 January at 10:00 in Asia/Tokyo and ends on 1 January at 20:00 in Pacific/Honolulu
- **THEN** Adunata refuses it with the error code of a last day before the first day

### Requirement: Rules in days ignore the times
The times of a gathering SHALL NOT change whether it has begun or ended, when its deadline for responses passes, whether its first day lies in the past or the span of a project. These rules SHALL count the first and the last day in the time zone of the instance. The first and the last day of a project SHALL stay days without a time.

#### Scenario: Begun before the start time
- **WHEN** a gathering starts today at 20:00 and it is 08:00 in the time zone of the instance
- **THEN** the gathering has begun

#### Scenario: Gathering in a far time zone
- **WHEN** the instance has the time zone Europe/Berlin and a gathering starts on 12 March 2027 at 09:00 in Asia/Tokyo
- **THEN** the gathering has begun once 12 March 2027 begins in Europe/Berlin

#### Scenario: Deadline
- **WHEN** a gathering with a deadline of 7 days gets a start time
- **THEN** its last day to answer stays the same day

#### Scenario: Span of a project
- **WHEN** a project holds one gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the project begins on 12 March 2027 and ends on 14 March 2027, without a time

### Requirement: Start and end of a gathering in the API
Every answer of the API that names the days of a gathering SHALL carry `start` and `end`. Each SHALL be an object with `date` for a gathering without times, or with `dateTime` and `timeZone` for a gathering with times. `date` of `end` SHALL be the last day itself. A request that creates or changes a gathering SHALL take the same two objects. The export of member data SHALL keep `firstDay` and `lastDay`.

#### Scenario: Whole days
- **WHEN** an organizer reads a gathering from 12 to 14 March 2027 without times
- **THEN** `start` is `{"date": "2027-03-12"}` and `end` is `{"date": "2027-03-14"}`

#### Scenario: Times
- **WHEN** an organizer reads a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00, both in Europe/Berlin
- **THEN** `start` is `{"dateTime": "2027-03-12T18:00:00+01:00", "timeZone": "Europe/Berlin"}` and `end` is `{"dateTime": "2027-03-14T15:00:00+01:00", "timeZone": "Europe/Berlin"}`

#### Scenario: Answer behind a personal link
- **WHEN** a member reads that gathering through the personal link
- **THEN** the gathering carries the same `start` and `end`

#### Scenario: Export
- **WHEN** an organizer exports the data of a member invited to that gathering
- **THEN** the gathering in the file holds `firstDay` `2027-03-12` and `lastDay` `2027-03-14` and no time

### Requirement: Offset of a time in the API
`dateTime` SHALL be an RFC 3339 string with seconds `00`. An answer SHALL always carry the offset that the zone has at that time. A request MAY leave the offset out when it names `timeZone`.

#### Scenario: Summer and winter
- **WHEN** an organizer reads a gathering that starts on 5 July 2027 at 18:00 in Europe/Berlin
- **THEN** `dateTime` of `start` is `2027-07-05T18:00:00+02:00`

#### Scenario: Request without an offset
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata stores 18:00 in Europe/Berlin

### Requirement: Refused forms of start and end in the API
Adunata SHALL refuse, with status 422 on that end, an offset that the zone does not have at that time with the error code `offsetMismatch`, a `dateTime` without `timeZone` with `required` and seconds other than `00` with `invalid`. It SHALL refuse an object that holds `date` together with `dateTime` or `timeZone` with `invalid`.

#### Scenario: Offset that does not fit
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00+02:00", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata refuses it with the error code `offsetMismatch` on `start`

#### Scenario: Time without a time zone
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00+01:00"}`
- **THEN** Adunata refuses it with the error code `required` on `start`

#### Scenario: Day with a time zone
- **WHEN** a request gives `start` as `{"date": "2027-03-12", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata refuses it with the error code `invalid` on `start`

#### Scenario: Seconds
- **WHEN** a request gives `dateTime` `2027-03-12T18:00:30+01:00`
- **THEN** Adunata refuses it with the error code `invalid` on that end

### Requirement: Time that the clock skips or repeats
A time that does not exist in its zone, because the clocks go forward, SHALL be stored as entered, and an answer SHALL give it the offset that held before the change. A time that exists twice, because the clocks go back, SHALL get the earlier of its two offsets.

#### Scenario: Skipped time
- **WHEN** an organizer stores a start on 28 March 2027 at 02:30 in Europe/Berlin and reads the gathering
- **THEN** `dateTime` of `start` is `2027-03-28T02:30:00+01:00`

#### Scenario: Repeated time
- **WHEN** an organizer stores a start on 31 October 2027 at 02:30 in Europe/Berlin and reads the gathering
- **THEN** `dateTime` of `start` is `2027-10-31T02:30:00+02:00`

### Requirement: Time zone of the instance for a page without a session
The answers of `GET /api/invitation` and `GET /api/project` SHALL carry the time zone of the instance as `instanceTimeZone`, so that a page behind a link can decide whether it names a time zone.

#### Scenario: Personal link
- **WHEN** a member opens a personal link in an instance with the time zone Europe/Berlin
- **THEN** the answer of `GET /api/invitation` holds `instanceTimeZone` `Europe/Berlin`

#### Scenario: Link to a project
- **WHEN** a member opens the link to a project in that instance
- **THEN** the answer of `GET /api/project` holds `instanceTimeZone` `Europe/Berlin`

### Requirement: Time fields in the form of a gathering
The form of a gathering SHALL show a time field "Start (optional)", in German "Beginn (freiwillig)", beside the first day and a time field "End (optional)", in German "Ende (freiwillig)", beside the last day. Both SHALL start empty and take every minute. Below them the hint "Without start and end, only the days count.", in German "Ohne Beginn und Ende gelten nur die Tage.", SHALL be the accessible description of both. The day strip SHALL stay below this block and show days only.

#### Scenario: Time that the other one requires
- **WHEN** an organizer enters 18:00 as the start and leaves the end empty
- **THEN** "End" carries `aria-required="true"`

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** "Start" and "End" are empty and the form shows no checkbox for time zones

#### Scenario: Order of the fields
- **WHEN** an organizer presses Tab from "First day" on
- **THEN** the focus runs through "Start", "Last day" and "End" in this order

#### Scenario: Narrow window with enlarged text
- **WHEN** an organizer opens the form at 390 px with text at 200 %
- **THEN** each time field stands below its day and above the next day, and the page does not scroll sideways

#### Scenario: Two groups
- **WHEN** an organizer opens the form at 1280 px in an instance with a current project
- **THEN** the time fields stand in the left group below "Description"

#### Scenario: Last day moves with the first day
- **WHEN** start and end hold 18:00 and 15:00 and the organizer moves the first day
- **THEN** the last day follows as before and both times stay

### Requirement: Checkbox for other time zones
Once a time is set, the form SHALL show the checkbox "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone", with the hint "Without the tick, both are in Berlin time.", in German "Ohne Häkchen gilt für beide die Ortszeit Berlin.", that names the city of the time zone of the instance. Without the tick both times SHALL hold in the time zone of the instance.

#### Scenario: Time entered
- **WHEN** an organizer enters 18:00 as the start
- **THEN** the checkbox appears without a tick and the form shows no field for a time zone

#### Scenario: Save without the tick
- **WHEN** an organizer saves a gathering with times and without the tick in an instance with the time zone Europe/Berlin
- **THEN** Adunata stores both times in Europe/Berlin

### Requirement: Fields for the time zones behind the checkbox
With the tick the form SHALL show the fields "Time zone of the start", in German "Zeitzone des Beginns", and "Time zone of the end", in German "Zeitzone des Endes", below the checkbox. Removing the tick SHALL hide them and keep every time as entered. The tick SHALL be set when the form opens a stored gathering with a time zone that differs from the one of the instance.

#### Scenario: Tick set
- **WHEN** the organizer sets the tick
- **THEN** both fields appear below the checkbox, the focus stays on the checkbox and no field above it moves

#### Scenario: Tick removed
- **WHEN** an organizer who chose Europe/Helsinki for the start at 18:00 removes the tick and saves
- **THEN** Adunata stores 18:00 in the time zone of the instance
- **AND** setting the tick again in the same open form shows Europe/Helsinki again

#### Scenario: Stored gathering with another zone
- **WHEN** an organizer opens the form of a stored gathering whose end lies in Europe/Helsinki in an instance with the time zone Europe/Berlin
- **THEN** the tick is set and the fields show "Berlin (UTC+1)" and "Helsinki (UTC+2)"

#### Scenario: Stored gathering in the zone of the instance
- **WHEN** an organizer opens the form of a stored gathering whose times both lie in the time zone of the instance
- **THEN** the checkbox shows without a tick

### Requirement: Defaults of the time zones in the form
The time zone of the start SHALL start with the time zone of the instance and the time zone of the end with the one of the start. While both are equal, a change of the time zone of the start SHALL set the time zone of the end too and announce "Time zone of the end set to Helsinki", in German "Zeitzone des Endes auf Helsinki gesetzt". A change of a time zone SHALL never change a time.

#### Scenario: End follows the start
- **WHEN** both fields show Berlin and the organizer chooses Helsinki as the time zone of the start
- **THEN** the time zone of the end shows Helsinki and a screen reader announces the change

#### Scenario: End chosen on its own
- **WHEN** the time zone of the end is Tallinn, the one of the start is Berlin and the organizer chooses Helsinki as the time zone of the start
- **THEN** the time zone of the end stays Tallinn

#### Scenario: Digits stay
- **WHEN** the start is 18:00 and the organizer changes its time zone
- **THEN** the start stays 18:00

### Requirement: Times checked on saving
On saving, the form SHALL refuse a start without an end with "Enter the end too, or clear the start.", in German "Gib auch das Ende an oder leere den Beginn.", at "End", and an end without a start with "Enter the start too, or clear the end.", in German "Gib auch den Beginn an oder leere das Ende.", at "Start". It SHALL then send nothing and move the focus to the first refused field.

#### Scenario: Only a start
- **WHEN** an organizer enters 18:00 as the start, leaves the end empty and presses "Save"
- **THEN** "End" shows "Enter the end too, or clear the start." and has the focus, and nothing is sent

#### Scenario: Both times cleared
- **WHEN** an organizer clears both times of a stored gathering and presses "Save"
- **THEN** the form saves the gathering without times

### Requirement: Half-typed time checked on saving
On saving, the form SHALL refuse a time field that holds only a part of a time with "Enter the full time, such as 18:00.", in German "Gib die Uhrzeit vollständig an, zum Beispiel 18:00.", and send nothing, so that a gathering is not stored without times unnoticed.

#### Scenario: Only the hours
- **WHEN** an organizer types only the hours of the end and presses "Save"
- **THEN** "End" shows "Enter the full time, such as 18:00." and has the focus, and nothing is sent

### Requirement: Order of start and end checked on saving
On saving, the form SHALL compare start and end as moments. With one time zone for both it SHALL refuse an end that is not later with "The end must lie after the start. Choose a later time or a later day.", in German "Das Ende muss nach dem Beginn liegen. Wähle eine spätere Uhrzeit oder einen späteren Tag.", at "End", and send nothing.

#### Scenario: End before start on one day
- **WHEN** an organizer enters 18:00 and 15:00 for a gathering of one day and presses "Save"
- **THEN** "End" shows "The end must lie after the start. Choose a later time or a later day." and has the focus

### Requirement: Order of start and end in two time zones checked on saving
With two different time zones the form SHALL refuse an end that is not a later moment than the start with "With these time zones the end does not lie after the start. Check the times and the time zones.", in German "Mit diesen Zeitzonen liegt das Ende nicht nach dem Beginn. Prüfe Uhrzeiten und Zeitzonen.", at "End", and send nothing.

#### Scenario: Later digits and earlier moment
- **WHEN** a gathering of one day starts at 18:00 in Lisbon and ends at 18:30 in Berlin and the organizer presses "Save"
- **THEN** "End" shows "With these time zones the end does not lie after the start. Check the times and the time zones."

#### Scenario: Earlier digits in a zone further west
- **WHEN** a gathering of one day starts at 18:00 in Berlin and ends at 17:30 in Lisbon and the organizer presses "Save"
- **THEN** the form saves the gathering

### Requirement: Messages of the time fields
A message about a time SHALL stand below the row of its day and its time in the full width of the row. Only the refused field SHALL carry the edge in the error colour and refer to the message. When day and time of one row are both refused, the message of the day SHALL stand first. A message SHALL go away as soon as the form accepts the times, also when another field than its own changed. For the order of start and end that is a change of a day, a time, the tick or a time zone.

#### Scenario: Message below the row
- **WHEN** "End" is refused at 390 px
- **THEN** its message is as wide as the row of "Last day" and "End", and only "End" has the edge in the error colour

#### Scenario: Advice of the message followed
- **WHEN** "End" shows "Enter the end too, or clear the start." and the organizer clears the start
- **THEN** the message disappears

#### Scenario: Time zone changed after a wrong order
- **WHEN** "End" shows the message about the order in two time zones and the organizer chooses a time zone of the start with which the end lies after it
- **THEN** the message disappears

#### Scenario: Time that is still wrong
- **WHEN** "End" shows the message about the order and the organizer enters another end that still lies before the start
- **THEN** the message stays

### Requirement: Time zone refused by the server
A time zone that the server refuses SHALL show "Adunata does not know this time zone. Choose another one.", in German "Adunata kennt diese Zeitzone nicht. Wähle eine andere.", below its own field and not below the other one, and the tick SHALL be set so that the field shows. Choosing another zone SHALL remove the message.

#### Scenario: Refused time zone of the end
- **WHEN** the server refuses the time zone of the end with the error code `unknownTimeZone`
- **THEN** the field "Time zone of the end" shows "Adunata does not know this time zone. Choose another one." and has the focus

### Requirement: Times kept by Save & add another
After "Save & add another", in German "Speichern & Weiter", the form SHALL keep the times, the tick and the time zones, as it keeps title, places and deadline, and empty the days.

#### Scenario: Next gathering
- **WHEN** an organizer saves a gathering from 18:00 to 21:30 in Helsinki with "Save & add another"
- **THEN** the form shows empty days, 18:00, 21:30, the tick and Helsinki in both fields

### Requirement: Times in a row of the gathering list
A row of a gathering with times SHALL show the times in the compact form of `user-interface` in a line of its own below the places and above the line of the projects, small and muted. The date block SHALL stay as it is. A row of a gathering without times SHALL show no such line.

#### Scenario: Row with times
- **WHEN** an organizer opens the list with a gathering from Friday 18:00 to Sunday 15:00
- **THEN** its row shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", below the places

#### Scenario: Row without times
- **WHEN** the list holds a gathering without times
- **THEN** its row looks as it does without this requirement

### Requirement: Times in the notice after a save
The notice after saving a gathering with times SHALL name it with the short form of `user-interface` in place of the span of days.

#### Scenario: Saved gathering
- **WHEN** an organizer saves "Rehearsal weekend" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the notice reads "Rehearsal weekend, Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00 saved."

### Requirement: Times in the cancellation mail
The cancellation mail of a gathering with times SHALL name the times in its subject and in its sentence in the short form of `user-interface`, and below its day strip in the full form, in the HTML part and in the text part. The calendar file that it carries SHALL hold the times.

#### Scenario: Subject
- **WHEN** an organizer cancels "Concert tour" from 5 July 2027 at 18:00 to 18 July 2027 at 14:00, both in Europe/Helsinki, in an instance with the time zone Europe/Berlin
- **THEN** the subject reads "Cancelled: Concert tour, Mon, July 5, 18:00 – Sun, July 18, 2027, 14:00 (both Helsinki time)", in German "Abgesagt: Konzertreise, Mo., 5. Juli, 18:00 – So., 18. Juli 2027, 14:00 (beides Ortszeit Helsinki)"

#### Scenario: Sentence
- **WHEN** an organizer cancels "Sectional rehearsal" in Springfield on 19 June 2027 from 10:00 to 17:00
- **THEN** the mail reads "Sectional rehearsal in Springfield, Sat, June 19, 2027, 10:00–17:00, does not take place. There is nothing more for you to do."

#### Scenario: Gathering without times
- **WHEN** an organizer cancels a gathering without times
- **THEN** the mail reads as it does without this requirement

### Requirement: Order of gatherings on one day
Where gatherings are ordered by their first day, gatherings with the same first day SHALL come in the order of their start times as the clock on the wall shows them, and a gathering without times SHALL come before them. This order SHALL hold in every list, on the pages of a project and in the mails of a project. A list that names the latest gathering first SHALL reverse it as a whole, so that the evening concert stands above the morning rehearsal.

#### Scenario: Rehearsal and concert on one day
- **WHEN** an organizer creates a concert on 19 June 2027 from 19:00 to 21:00 and then a rehearsal on the same day from 10:00 to 13:00
- **THEN** the list of gatherings names the rehearsal above the concert

#### Scenario: Gathering without times on that day
- **WHEN** a third gathering on 19 June 2027 has no times
- **THEN** it stands above the rehearsal

#### Scenario: List with the latest gathering first
- **WHEN** that day has passed and an organizer opens the year among the past gatherings
- **THEN** the list names the concert, then the rehearsal and then the gathering without times

### Requirement: Time zone that the browser does not know in the form
When the browser does not know a time zone of the form, the form SHALL still open and save. It SHALL then skip its own check of the order of start and end and let the server decide.

#### Scenario: Instance in a zone the browser lacks
- **WHEN** an organizer opens the form of a gathering with times in a browser that does not know the time zone of the instance
- **THEN** the form opens, and a save sends the times to the server without the check of their order

## MODIFIED Requirements

### Requirement: Subject of the cancellation mail
The subject of the mail that informs of a cancellation SHALL name the title and the span of a gathering without times, or the times of a gathering with times as "Times in the cancellation mail" says, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering without times
- **THEN** Adunata sends every member it informs a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

### Requirement: Cancellation mail content
The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Cancelled: ", in German "Abgesagt: ", and the title, a day strip with a dashed edge whose every weekday and every number is struck through on its own, then the greeting, the sentence that the gathering does not take place followed by "There is nothing more for you to do.", in German "Du musst nichts weiter tun.", and the sentence about the calendar file. Its plain text part SHALL carry the same content. For a gathering with times the line below the day strip and the sentence SHALL name the times as "Times in the cancellation mail" says.

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, the heading "Cancelled: Probenwochenende", in German "Abgesagt: Probenwochenende", a day strip with a dashed edge in which the German "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and the German "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the struck cells "Fri", "12", "Sat", "13", "Sun" and "14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Legal links in the cancellation mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer cancels a gathering for a member whose language is German
- **THEN** both parts of the cancellation mail end with links labelled "Privacy notice", in German "Datenschutzerklärung", and "Imprint", in German "Impressum", to the two addresses, after the sentence about the calendar file
