# Spec Delta

## ADDED Requirements

### Requirement: Marks of a gathering in the mails of a project
The entry of a gathering in every mail of a project SHALL show marked places in its place line and marked days in its full date, as the invitation mail does. The span of the project in the mail SHALL carry no mark.

#### Scenario: Entry with both marks
- **WHEN** Adunata sends the mail of a project with a gathering at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** its entry reads "March 2027, probably Harz", the title and "Probably Friday, March 12 to Sunday, March 14, 2027" in both parts, in German "März 2027, voraussichtlich Harz" and "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027"
- **AND** the line below the name of the project names March 12–14, 2027 without "probably"

## MODIFIED Requirements

### Requirement: Rows of the gatherings in the mail of a project
Each gathering SHALL be one row with 16 px between rows, showing the place line as `mail-place` forms it, or with marked places as "Marked places in a line with the month" of `gatherings` says, in muted italics, the title in 18 px inside a `strong`, the full date as `full-date-*` forms it, or the times as "Times of a gathering in the mails of a project" says, and in muted text the line of its deadline. The titles SHALL be no headings.

#### Scenario: Titles are no headings
- **WHEN** someone reads the HTML part of a mail of a project
- **THEN** each title of a gathering stands inside a `strong` with 18 px and no `h2` or `h3` holds it

#### Scenario: Gathering without a place
- **WHEN** a mail of a project, such as the invitation or the reminder, names a gathering without a place in March 2027
- **THEN** the place line of that gathering reads "Place to follow, March 2027", in German "Ort folgt, März 2027", in both parts of the mail

### Requirement: Times of a gathering on the pages of a project
The card of a gathering on the page of a project for members SHALL show the times of a gathering with times in the compact form of `user-interface` directly below its day strip. Every line of a page of a project that names a gathering by its span of days SHALL name a gathering with times in the short form in place of that span. The first and the last day of the project itself SHALL stay days. Cards and lines SHALL show the mark of days that are not fixed yet, as `user-interface` says.

#### Scenario: Card of a gathering
- **WHEN** a member opens the link to a project with a gathering from Friday 18:00 to Sunday 15:00
- **THEN** the card of the gathering shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", below its day strip

#### Scenario: Line with a gathering
- **WHEN** a member opens the past gatherings on the page of a project that holds a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** its line names "Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00"

#### Scenario: Span of the project
- **WHEN** that gathering is the only one of the project
- **THEN** the head of the project names 12 to 14 March 2027 and no time

#### Scenario: Gathering without times
- **WHEN** a project holds a gathering without times whose days are not marked
- **THEN** every line and card names its days as before

#### Scenario: Card with marked days
- **WHEN** a member opens the link to a project with a gathering from 12 to 14 March 2027 without times and with marked days
- **THEN** its card shows "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März", below its day strip

#### Scenario: Declined gathering of an asked member
- **WHEN** an organizer opens the page of an asked member who declined that gathering
- **THEN** the row of the gathering names its days with "Probably" before them
