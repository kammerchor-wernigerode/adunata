# Spec Delta

## ADDED Requirements

### Requirement: Times of a gathering on the pages of a project
The card of a gathering on the page of a project for members SHALL show the times of a gathering with times in the compact form of `user-interface` directly below its day strip. Every line of a page of a project that names a gathering by its span of days SHALL name a gathering with times in the short form in place of that span. The first and the last day of the project itself SHALL stay days.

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
- **WHEN** a project holds a gathering without times
- **THEN** every line and card names its days as before

### Requirement: Times of a gathering in the mails of a project
A mail of a project that names a gathering with its full date SHALL name a gathering with times in the full form of `user-interface`. The span of the project in the mail SHALL stay days.

#### Scenario: Entry of a gathering
- **WHEN** a member reads the mail of a project with a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00 in German
- **THEN** the entry of the gathering reads "Friday, March 12, 18:00 to Sunday, March 14, 2027, 15:00", in German "Freitag, 12. März, 18:00 bis Sonntag, 14. März 2027, 15:00"

#### Scenario: Gathering without times
- **WHEN** the project holds a gathering without times
- **THEN** its entry names the full date as before

## MODIFIED Requirements

### Requirement: Calendar file of the mail of a project
Every mail of a project SHALL carry one calendar file with one `VEVENT` per named gathering, in the order of the gatherings in the mail. Each `VEVENT` SHALL equal the event of the calendar file of that single gathering, with the same `UID` and `SEQUENCE`, so a calendar that holds the single file of a gathering updates that entry and adds no second one. Adunata SHALL read every gathering in the transaction that queues the mail. The file SHALL hold one `VTIMEZONE` for each distinct time zone of all its entries, before the first `VEVENT`, with one part for each rule that holds at a time of any entry and for the rule that follows it, ordered by the start of the rule.

#### Scenario: One event per gathering
- **WHEN** Adunata sends the mail of a project with three named gatherings
- **THEN** its calendar file holds one `VCALENDAR` with three `VEVENT`, and each has the `UID` and `SEQUENCE` of the calendar file of its gathering

#### Scenario: Winter and summer gathering in one file
- **WHEN** the mail of a project names a gathering on 12 March 2027 and one on 5 July 2027, both with times in Europe/Berlin
- **THEN** the file holds one `VTIMEZONE` with `TZID:Europe/Berlin` before the first `VEVENT`, with the `STANDARD` part that starts `20261025T030000`, the `DAYLIGHT` part that starts `20270328T020000` and the `STANDARD` part that starts `20271031T030000`, each once
