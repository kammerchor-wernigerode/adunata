## MODIFIED Requirements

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
