# Spec Delta

## MODIFIED Requirements

### Requirement: Days offered by the form of a gathering
A calendar of the form SHALL enable only days that can be valid, and a native day field SHALL carry them as its limits. The limits of a native day field SHALL begin at the stored day when that lies earlier. The form SHALL move the last day along with the first day.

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

### Requirement: Selectable days of the deadline calendar
The calendar of the deadline SHALL enable only the days from today by the date of the browser up to two days before the first day. A native day field SHALL carry the same days as its limits, which begin at the stored day when that lies earlier. Both SHALL be disabled without a first day. They SHALL also be disabled when no such day is left, except a native field that still holds a refused day, which then has no limits.

#### Scenario: Enabled days
- **WHEN** an organizer opens the calendar of the deadline
- **THEN** only the days from today by the date of the browser up to two days before the first day are enabled

#### Scenario: No first day
- **WHEN** the form has no first day or the first day is tomorrow
- **THEN** the calendar of the deadline is disabled

### Requirement: Deadline in the form
The form of the gathering SHALL offer the deadline as an optional number with the unit days or weeks and, next to it, a calendar for the last day to answer. A number in weeks SHALL count 7 days per week. Choosing a day in the calendar SHALL set the number in days. Changing the number or the unit SHALL move the day in the calendar. An empty number SHALL mean no deadline. While a native day field holds a refused day, the empty number SHALL block the save instead and a change of the unit SHALL leave that day.

#### Scenario: Number, unit and calendar
- **WHEN** an organizer opens the form of a gathering
- **THEN** the form offers the deadline as an optional number with the unit days or weeks and, next to it, a calendar for the last day to answer

#### Scenario: Weeks count 7 days
- **WHEN** an organizer enters a number in weeks
- **THEN** the number counts 7 days per week

#### Scenario: Calendar sets the number
- **WHEN** an organizer chooses a day in the calendar
- **THEN** the form sets the number in days

#### Scenario: Number or unit moves the day
- **WHEN** an organizer changes the number or the unit
- **THEN** the calendar moves to the matching day

#### Scenario: Empty number means no deadline
- **WHEN** the number is empty and no refused day stands beside it
- **THEN** the gathering has no deadline

## ADDED Requirements

### Requirement: Values of a gathering checked on saving
On saving, the form SHALL refuse a missing title, first or last day with "Fill in this field.", missing places with "Enter at least one place.", a changed first day before today with "The first day cannot lie in the past." and a last day before the first day with "The last day cannot lie before the first day." It SHALL then send nothing and move the focus to the first refused field.

#### Scenario: Empty days
- **WHEN** an organizer fills in title and place of a new gathering, leaves both days empty and presses "Save", on a phone or on a computer
- **THEN** both days show "Fill in this field." and nothing is sent

#### Scenario: First day in the past
- **WHEN** an organizer chooses yesterday as the first day in a native day field whose picker offers that day and presses "Save"
- **THEN** the first day shows "The first day cannot lie in the past." and nothing is sent

#### Scenario: Running gathering
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and presses "Save"
- **THEN** the form saves the gathering

### Requirement: Last day to answer in a native day field
A day later than two days before the first day that a native day field for the last day to answer hands over SHALL stay in the field, empty the number and show "Choose a day up to March 12, 2027.", in German "Wähle einen Tag bis 12. März 2027.", with the latest possible day. The form SHALL send nothing while that day stands there and move the focus to it on saving. Clearing the field SHALL mean no deadline.

#### Scenario: Day too close to the gathering
- **WHEN** the first day is 14 March 2027, the deadline is 7 days and an organizer chooses 13 March 2027 in a native day field whose picker offers that day
- **THEN** the message shows, the number becomes empty and the field keeps 13 March 2027

#### Scenario: Save with a day too close to the gathering
- **WHEN** the organizer presses "Save" while the message shows
- **THEN** nothing is sent and the last day to answer has the focus

#### Scenario: First day moves behind the day
- **WHEN** the organizer changes the first day to 20 March 2027 while 13 March 2027 is refused as the last day to answer
- **THEN** the message disappears and the number becomes 6

#### Scenario: Earlier first day leaves no day
- **WHEN** 13 March is refused as the last day to answer and the organizer changes the first day to tomorrow
- **THEN** the field keeps 13 March and shows "No day to answer is left before the first day. Clear the field.", in German "Vor dem ersten Tag ist kein Tag für Antworten mehr frei. Leere das Feld."

#### Scenario: Cleared deadline
- **WHEN** an organizer clears the last day to answer on a phone
- **THEN** the number becomes empty and the form saves the gathering without a deadline
