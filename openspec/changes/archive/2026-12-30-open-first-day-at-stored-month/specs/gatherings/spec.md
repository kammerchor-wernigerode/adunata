# Spec Delta

## MODIFIED Requirements

### Requirement: Days offered by the form of a gathering
A calendar of the form SHALL enable only days that can be valid, and a native day field SHALL carry them as its limits. The limits of a native day field SHALL begin at the stored day when that lies earlier. The form SHALL move the last day along with the first day. After "Save & add another", in German "Speichern & Weiter", the calendar of the empty first day SHALL open at the month of the first day of the gathering just stored.

#### Scenario: Calendar of the first day
- **WHEN** an organizer opens the calendar of the first day
- **THEN** every day before today by the date of the browser is disabled, except the first day already chosen, and today is enabled

#### Scenario: Calendar of the last day
- **WHEN** an organizer has chosen 12 March as the first day and opens the calendar of the last day
- **THEN** every day before 12 March is disabled and 12 March is enabled

#### Scenario: Last day moves with the first day
- **WHEN** the first day is 12 March, the last day is 14 March and the organizer changes the first day to 15 March
- **THEN** the form shows 17 March as the last day

#### Scenario: First day typed digit by digit
- **WHEN** the first day is 14 March, the last day is 16 March and typing a new first day empties the native day field for a moment before it holds 10 February
- **THEN** the form shows 12 February as the last day

#### Scenario: Nothing moves without both days
- **WHEN** the last day is set, the form never had a first day since then and the organizer chooses one
- **THEN** the last day stays as it was

#### Scenario: Month of the first day after Save & add another
- **WHEN** today is 10 March 2027, an organizer stores a gathering from 19 to 21 September 2027 with "Save & add another" on a device with a fine pointer and opens the calendar of the first day
- **THEN** the calendar shows September 2027 without a chosen day, the field still asks to choose a day and every day from 10 March 2027 on is enabled

#### Scenario: Month of the first day after a refused save
- **WHEN** an organizer has stored a gathering in September 2027 with "Save & add another", chooses "Save & add another" again without a day and then opens the calendar of the first day
- **THEN** the form marks the empty first day and the calendar shows September 2027

#### Scenario: Month of the first day once a day is chosen
- **WHEN** an organizer has stored a gathering in September 2027 with "Save & add another", chooses 19 October 2027 as the next first day and opens the calendar of the first day again
- **THEN** the calendar shows October 2027 with 19 October chosen

#### Scenario: Month of the first day in a form opened anew
- **WHEN** today is 10 March 2027, an organizer has stored a gathering in September 2027 with "Save & add another", opens the form for a new gathering anew and opens the calendar of the first day
- **THEN** the calendar shows March 2027
