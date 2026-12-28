# Spec Delta

## MODIFIED Requirements

### Requirement: Head of the overview
The overview SHALL show on the page colour, in this order, the place in italics with month and year, or only month and year in italics for a gathering without a place, the title as main heading with the action "Edit gathering", in German "Treffen bearbeiten", while the gathering is neither ended nor cancelled, the day strip, the line about the last day to answer and the description. A cancelled gathering SHALL show its day strip with a dashed edge and the line "Cancelled", in German "Abgesagt".

#### Scenario: Open gathering
- **WHEN** an organizer opens the overview of a gathering at Kloster Drübeck in March 2027
- **THEN** the page shows "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", in italics, then the title as `h1`, then the day strip, and no section surrounds them

#### Scenario: Gathering without a place
- **WHEN** an organizer opens the overview of a gathering without a place in March 2027
- **THEN** the italic line above the title reads "March 2027", in German "März 2027", without a comma before it and without "Place to follow", in German "Ort folgt"

### Requirement: Content of the calendar file
The calendar file SHALL follow RFC 5545. It SHALL hold `VERSION:2.0`, `PRODID:-//Adunata//Adunata//EN`, `CALSCALE:GREGORIAN` and one `VEVENT` with, in this order, `UID`, `DTSTAMP`, `DTSTART`, `DTEND`, `SUMMARY`, `LOCATION` only when the gathering has a place, `DESCRIPTION` only when the gathering has one, `STATUS`, `TRANSP:OPAQUE`, `CREATED`, `LAST-MODIFIED` and `SEQUENCE`. `LOCATION` SHALL hold every place in order, joined by a comma and a space, and escaped like every text of the file.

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
