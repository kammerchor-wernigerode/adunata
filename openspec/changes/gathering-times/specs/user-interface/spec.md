# Spec Delta

## ADDED Requirements

### Requirement: Time of day in a text
A time of day SHALL read as hours and minutes on a clock of 24 hours, such as 18:00, in every language and without a word for "o'clock". A page and a mail SHALL show the time as it holds in its own time zone and SHALL never convert it to the time zone of the reader.

#### Scenario: Reader in another time zone
- **WHEN** a member whose browser uses the time zone America/New_York opens a gathering that starts at 18:00 in Europe/Berlin
- **THEN** the page names 18:00

#### Scenario: English
- **WHEN** a member reads the start of that gathering in English
- **THEN** the page names 18:00 and not "6:00 PM"

### Requirement: Compact form of start and end
Where the days of a gathering stand visibly beside it, a start and an end with times SHALL read in the compact form: weekday and time of each end, joined by "to", in German "bis". A gathering of one day SHALL name only the two times. A gathering of 8 days or more SHALL also name day and month of each end, because its weekdays repeat.

#### Scenario: Three days
- **WHEN** a gathering starts on Friday 12 March 2027 at 18:00 and ends on Sunday 14 March 2027 at 15:00
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the compact form reads "10:00 to 17:00", in German "10:00 bis 17:00"

#### Scenario: Seven days
- **WHEN** a gathering starts on Monday 5 July 2027 at 18:00 and ends on Sunday 11 July 2027 at 14:00
- **THEN** the compact form reads "Mon 18:00 to Sun 14:00", in German "Mo., 18:00 bis So., 14:00"

#### Scenario: Fourteen days
- **WHEN** a gathering starts on Monday 5 July 2027 at 18:00 and ends on Sunday 18 July 2027 at 14:00
- **THEN** the compact form reads "Mon, July 5, 18:00 to Sun, July 18, 14:00", in German "Mo., 5. Juli, 18:00 bis So., 18. Juli, 14:00"

### Requirement: Short form of start and end
In a line, a sentence or a subject that names a gathering without its days beside it, a start and an end with times SHALL read in the short form: short weekday, day, month and time of each end, with the year once at the last day. A gathering of one day SHALL name the day once and both times. A gathering across two years SHALL name the year at each end.

#### Scenario: Several days in one year
- **WHEN** a gathering starts on 12 March 2027 at 18:00 and ends on 14 March 2027 at 15:00
- **THEN** the short form reads "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the short form reads "Sat, June 19, 2027, 10:00–17:00", in German "Sa., 19. Juni 2027, 10:00–17:00"

#### Scenario: One day in two time zones
- **WHEN** a gathering on 19 June 2027 starts at 10:00 in Europe/Berlin and ends at 17:00 in Europe/Helsinki
- **THEN** the short form joins the times with "to", in German "bis", and reads "Sat, June 19, 2027, 10:00 (Berlin time) to 17:00 (Helsinki time)", in German "Sa., 19. Juni 2027, 10:00 (Ortszeit Berlin) bis 17:00 (Ortszeit Helsinki)"

#### Scenario: Two years
- **WHEN** a gathering starts on 30 December 2027 at 18:00 and ends on 2 January 2028 at 12:00
- **THEN** the short form reads "Thu, December 30, 2027, 18:00 – Sun, January 2, 2028, 12:00", in German "Do., 30. Dezember 2027, 18:00 – So., 2. Januar 2028, 12:00"

### Requirement: Full form of start and end
Below the day strip of a mail and in an entry of a mail that names a gathering with its full date, a start and an end with times SHALL read in the full form: full weekday, day, month and time of each end, joined by "to", in German "bis", with the year as in the short form.

#### Scenario: Several days in one year
- **WHEN** a gathering starts on 12 March 2027 at 18:00 and ends on 14 March 2027 at 15:00
- **THEN** the full form reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00"

#### Scenario: One day
- **WHEN** a gathering starts and ends on 19 June 2027, at 10:00 and at 17:00
- **THEN** the full form reads "Saturday, June 19, 2027, 10:00 to 17:00", in German "Samstag, 19. Juni 2027, 10:00 bis 17:00"

### Requirement: Gathering without times in a text
A gathering without times SHALL read at every place as it does without this requirement. No form SHALL add a time, a word or a mark to it.

#### Scenario: Whole days
- **WHEN** a gathering from 12 to 14 March 2027 has no times
- **THEN** the list of gatherings, the overview, the response page and the mails name its days and no time

### Requirement: Time zone named in a text
A text SHALL name no time zone while both times lie in the time zone of the instance. It SHALL name the zone once after both times while both lie in one other zone. It SHALL name the zone of each time directly after that time while start and end lie in two different zones, also when one of them is the zone of the instance. Two zones SHALL count as different when their names differ.

#### Scenario: Zone of the instance
- **WHEN** the instance has the time zone Europe/Berlin and both times of a gathering lie in Europe/Berlin
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00" and names no zone

#### Scenario: One other zone for both
- **WHEN** both times lie in Europe/Helsinki
- **THEN** the compact form reads "Fri 18:00 to Sun 15:00 (both Helsinki time)", in German "Fr., 18:00 bis So., 15:00 (beides Ortszeit Helsinki)"

#### Scenario: Two different zones
- **WHEN** the start lies in Europe/Berlin and the end in Europe/Helsinki
- **THEN** the compact form reads "Fri 18:00 (Berlin time) to Sun 15:00 (Helsinki time)", in German "Fr., 18:00 (Ortszeit Berlin) bis So., 15:00 (Ortszeit Helsinki)"

#### Scenario: Other name with the same clock
- **WHEN** the instance has the time zone Europe/Berlin and both times lie in Europe/Vienna
- **THEN** the text names "(both Vienna time)", in German "(beides Ortszeit Wien)"

### Requirement: City of a time zone
A text of a page or of a mail SHALL name a time zone by its city and never by an abbreviation or an offset. Only the field and the list of time zones show an offset beside the city. The city SHALL be the last part of the name of the zone with each underscore as a space. The German catalog SHALL hold the German name of a city whose German name differs, both catalogs SHALL hold a name for a zone whose last part misleads, and every other city SHALL keep the name of the zone.

#### Scenario: Name with an underscore
- **WHEN** a text names the zone America/New_York
- **THEN** it reads "New York time", in German "Ortszeit New York"

#### Scenario: Name with three parts
- **WHEN** a text names the zone America/North_Dakota/Center
- **THEN** it reads "Center, North Dakota time", in German "Ortszeit Center, North Dakota", from the catalogs

#### Scenario: City with a German name
- **WHEN** a German text names the zone Europe/Prague
- **THEN** it reads "Prague time", in German "Ortszeit Prag"

#### Scenario: City without a German name
- **WHEN** a German text names the zone Europe/Helsinki
- **THEN** it reads "Helsinki time", in German "Ortszeit Helsinki"

### Requirement: Same text of the times on a page and in a mail
A page and a mail SHALL write the same form of the same gathering with the same characters. No line break SHALL fall between a short weekday and the time that follows it, between a day and its month or directly before a time. Where a line is narrower than such a unit, the text SHALL break and SHALL NOT be cut or widen the page.

#### Scenario: Page and mail
- **WHEN** a member reads the short form of a gathering in the subject of the invitation mail and in a line of a page, both in German
- **THEN** both read "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00", in German "Fr., 12. März, 18:00 – So., 14. März 2027, 15:00"

#### Scenario: Narrow window
- **WHEN** the compact form breaks into two lines at 390 px
- **THEN** "Fri 18:00" stays on one line

#### Scenario: Long form in a narrow window
- **WHEN** the compact form of a gathering of 14 days breaks at 390 px
- **THEN** "July 18", in German "18. Juli", stays on one line and no line starts with a time

### Requirement: Field for a time zone
A field for a time zone SHALL be a button that opens a list with a search field, on every device, also where the primary pointer is coarse. The button SHALL show city and offset of the chosen zone, such as "Helsinki (UTC+2)". Its accessible name SHALL be its label and that text. The field SHALL always hold a zone and offer no way to clear it.

#### Scenario: Closed field
- **WHEN** an organizer has chosen Europe/Helsinki for a time on 12 March 2027
- **THEN** the button reads "Helsinki (UTC+2)" and a screen reader reads "Time zone of the end Helsinki (UTC+2)", in German "Zeitzone des Endes Helsinki (UTC+2)"

#### Scenario: Phone
- **WHEN** an organizer opens the field on a phone
- **THEN** the list of Adunata with its search field opens and not a native select

### Requirement: Offset in the field for a time zone
The field SHALL show the offset at the time of its field, at noon of its day while the time is empty and of today without a day. For a zone that the browser does not know it SHALL show the city without an offset.

#### Scenario: Offset in summer
- **WHEN** the day of that time changes to 5 July 2027
- **THEN** the button reads "Helsinki (UTC+3)"

#### Scenario: Zone that the browser does not know
- **WHEN** the field holds a zone that the browser does not know
- **THEN** the button and the entry of the list show its city and no offset, and the form still works

### Requirement: List of time zones
The list SHALL open with the focus in the search field "Search time zone", in German "Zeitzone suchen", and scrolled to the chosen zone. It SHALL name the time zone of the instance first with the note "Time zone of the instance", in German "Zeitzone der Instanz", and then every other zone by city. An entry SHALL show the city and below it, muted, the name of the zone and its offset. The list SHALL always hold the zone of the instance and the zones of both fields.

#### Scenario: Entry
- **WHEN** an organizer opens the list
- **THEN** the entry of Helsinki shows "Helsinki" and below it "Europe/Helsinki, UTC+2"

#### Scenario: Zone that the browser does not list
- **WHEN** the instance has the time zone UTC and the browser does not list UTC among its zones
- **THEN** the list starts with UTC and the note "Time zone of the instance"

#### Scenario: Keyboard
- **WHEN** an organizer moves with the arrow keys to an entry and presses Enter
- **THEN** the list closes, the field shows that zone and has the focus
- **AND** Escape instead closes the list without a change

### Requirement: Names left out of the list of time zones
Of the zones that the browser names, the list SHALL offer only those in the form `Area/City`. The zone of the instance and the chosen and stored zones of both fields SHALL stay in the list. The list SHALL leave out another zone of the browser with the same city as one of them, because browsers keep old names such as `Asia/Calcutta`.

#### Scenario: Name with a reversed sign
- **WHEN** the browser names `Etc/GMT+2`, which lies two hours behind UTC
- **THEN** the list does not offer it

#### Scenario: Old name of the same city
- **WHEN** the instance has the time zone Asia/Kolkata and the browser names Asia/Calcutta
- **THEN** the list names Kolkata once, as the time zone of the instance

### Requirement: Search in the list of time zones
The search SHALL find a zone by its city in the shown language, by the name of the zone and by its offset, and SHALL match only connected characters. Without a match the list SHALL read "No time zone matches “hel”. Try a larger city in the same country.", in German "Keine Zeitzone passt auf „hel“. Versuch es mit einer größeren Stadt im selben Land.", with the typed term.

#### Scenario: Three ways to one zone
- **WHEN** an organizer types "hel", "Europe/Hel" or "UTC+2"
- **THEN** each list holds Helsinki

#### Scenario: German name
- **WHEN** an organizer types "Prag" in the German interface
- **THEN** the list holds the zone Europe/Prague as "Prague", in German "Prag"

#### Scenario: No match
- **WHEN** an organizer types "xyz"
- **THEN** the list shows the sentence with "xyz" and no entry

### Requirement: Size of the list of time zones
The list SHALL be as wide as its field and at least 18rem, and never wider than the window. An entry SHALL be at least 44 px high and SHALL break its text instead of cutting it.

#### Scenario: Narrow window with enlarged text
- **WHEN** an organizer opens the list at 390 px with text at 200 %
- **THEN** the list fits into the window, every entry shows its whole text and the page does not scroll sideways

## MODIFIED Requirements

### Requirement: Project line on pages about a gathering
A gathering that lies in one or more projects SHALL show on a page or in a mail about one gathering, directly below the day strip, or below the line of the times of a gathering with times, and muted in small text, the line "Part of {names}", in German "Teil von {names}". `{names}` SHALL be the current names of its projects by name ignoring case, joined in the language of the reader as "Joined places" of `gatherings` joins places. A gathering without a project SHALL show no line.

#### Scenario: Response page of a gathering in a project
- **WHEN** a member whose language is English opens the personal link of an open gathering with a description that lies in the project "Weihnachtsoratorium 2027"
- **THEN** directly below the day strip and before the description the page shows "Part of Weihnachtsoratorium 2027" muted in small text, and the line holds no link
- **AND** a member whose language is German gets the German text instead: "Part of Weihnachtsoratorium 2027", in German "Teil von Weihnachtsoratorium 2027"

#### Scenario: Two projects by name ignoring case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and a member whose language is English opens its personal link
- **THEN** the line reads "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil von Passion 2028 und Weihnachtsoratorium 2027"

#### Scenario: Names of mixed case
- **WHEN** a gathering lies in the projects "Weihnachtsoratorium", "passion" and "Johannes" and a member whose language is English opens its personal link or reads its invitation
- **THEN** the line reads "Part of Johannes, passion, and Weihnachtsoratorium", in German "Teil von Johannes, passion und Weihnachtsoratorium", on the response page, on the overview, in the list by date and in the mail

#### Scenario: Three projects
- **WHEN** a gathering lies in the projects "C", "A" and "B" and an organizer opens its overview
- **THEN** the line reads "Part of A, B, and C", in German "Teil von A, B und C"

#### Scenario: Gathering without a project
- **WHEN** a member opens the personal link of a gathering that lies in no project and an organizer opens its overview
- **THEN** neither page shows "Part of", in German "Teil von", the day strip of the response page is followed by the description of the gathering, and the day strip of the overview is followed by the notes for a cancelled or ended gathering, the deadline and the description

#### Scenario: Response page in every state with a day strip
- **WHEN** a member opens the personal link of a gathering in the project "Passion 2028" that is cancelled, that has begun or that has ended
- **THEN** the page shows "Part of Passion 2028", in German "Teil von Passion 2028", below the day strip in each of the three states

#### Scenario: Renamed project on the next load
- **WHEN** an organizer renames the project "Passion 2028" to "Passion 2029" and then opens the overview of a gathering in it, and a member opens the personal link of that gathering
- **THEN** both pages read "Part of Passion 2029", in German "Teil von Passion 2029"

#### Scenario: Gathering with times in a project
- **WHEN** a member opens the personal link of a gathering with times that lies in the project "Passion 2028"
- **THEN** the line of the times stands directly below the day strip and "Part of Passion 2028", in German "Teil von Passion 2028", directly below that line
