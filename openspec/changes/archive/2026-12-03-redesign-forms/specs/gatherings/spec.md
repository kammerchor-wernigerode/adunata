## ADDED Requirements

### Requirement: Day strip in the form
The form of a gathering SHALL show the day strip of the chosen first and last day below the two fields. The strip SHALL follow the fields as they change. It SHALL be absent while either day is missing.

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** the form shows no day strip

#### Scenario: Days chosen
- **WHEN** an organizer chooses 12 March 2027 as first day and 14 March 2027 as last day
- **THEN** the form shows a day strip with three cells for Friday 12, Saturday 13 and Sunday 14

#### Scenario: Longer gathering
- **WHEN** the chosen days span 14 days
- **THEN** the strip shows the first day, the number of days and the last day

### Requirement: Texts of the deadline in the form
The deadline of the form SHALL carry the legend "Frist für Antworten", the question "Wie lange vor dem ersten Tag endet die Frist?" and below the number the hint "Leer heißt keine Frist.". While the form has a first day and a number, a sentence SHALL name the last day to answer computed from the days in the form, followed by "Danach können Mitglieder nur noch absagen.". The calendar for the last day to answer SHALL stay.

#### Scenario: Sentence from the form
- **WHEN** an organizer enters 14 March 2027 as first day and 7 days as deadline
- **THEN** the form says "Letzter Tag für Antworten: Sa., 6. März 2027. Danach können Mitglieder nur noch absagen." and the calendar shows 6 March 2027

#### Scenario: No number
- **WHEN** the number of the deadline is empty
- **THEN** the form shows no sentence about the last day to answer

#### Scenario: Narrow screen
- **WHEN** the form is 390 px wide with the text enlarged to 200 %
- **THEN** the fields of the deadline wrap and the page does not scroll sideways
