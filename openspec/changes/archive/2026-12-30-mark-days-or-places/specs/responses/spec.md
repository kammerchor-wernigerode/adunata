# Spec Delta

## ADDED Requirements

### Requirement: Language of a mark in the calendar file
The word before marked places in `LOCATION` SHALL be in the stored language of the member who downloads the file or gets the mail with it.

#### Scenario: Member who reads German
- **WHEN** a member whose stored language is German downloads the file of a gathering at "Hannover" and "Celle" with marked places, in a browser set to English
- **THEN** `LOCATION` holds the text for "Probably Hannover\, Celle" in the language of the member, in German "Voraussichtlich Hannover\, Celle"

#### Scenario: File of a mail and of the page
- **WHEN** the same member gets the invitation mail and downloads the file from the response page without a change in between
- **THEN** both files are equal

## MODIFIED Requirements

### Requirement: Content of the calendar file
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION` only when the gathering has a place, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`. `LOCATION` SHALL hold every place in order, joined by a comma and a space, with "Probably" once before all of them when the places are marked, and escaped like every text of the file.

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

#### Scenario: Marked places
- **WHEN** a member whose language is English downloads the file of a gathering at "Music academy" and "Town hall Springfield" with marked places
- **THEN** the file holds `LOCATION:Probably Music academy\, Town hall Springfield`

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

### Requirement: Head of the overview
The overview SHALL show on the page colour, in this order, the place in italics with month and year, or month and year before marked places, or only month and year in italics for a gathering without a place, the title as main heading with the action "Edit gathering", in German "Treffen bearbeiten", while the gathering is neither ended nor cancelled, the day strip, the line about the last day to answer and the description. A cancelled gathering SHALL show its day strip with a dashed edge and the line "Cancelled", in German "Abgesagt".

#### Scenario: Open gathering
- **WHEN** an organizer opens the overview of a gathering at Kloster Drübeck in March 2027
- **THEN** the page shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title as `h1`, then the day strip, and no section surrounds them

#### Scenario: Gathering without a place
- **WHEN** an organizer opens the overview of a gathering without a place in March 2027
- **THEN** the italic line above the title reads "March 2027", in German "März 2027", without a comma before it and without "Place to follow", in German "Ort folgt"

#### Scenario: Marked place
- **WHEN** an organizer opens the overview of a gathering at "Harz" in March 2027 with marked places
- **THEN** the italic line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"

### Requirement: Times of a gathering below its day strip
The response page and the overview of a gathering SHALL show the times of a gathering with times in the compact form of `user-interface` in a line directly below the day strip and above the line that names its projects, which stands above the note of a cancelled gathering as before. The line SHALL have the size and colour of normal text and SHALL be muted for a cancelled gathering. The day strip and its name for screen readers SHALL stay as they are. With marked days the line SHALL carry the mark and SHALL also show for a gathering without times, as "Marked days beside their days" of `user-interface` says.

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

#### Scenario: Marked days
- **WHEN** a member opens the personal link of a gathering from Friday 18:00 to Sunday 15:00 with marked days
- **THEN** the line reads "Probably Fri 18:00 to Sun 15:00", in German "Voraussichtlich Fr., 18:00 bis So., 15:00"
