# Spec Delta

## MODIFIED Requirements

### Requirement: Deadline for responses
A gathering SHALL have an optional deadline for responses, stored as a whole number of days before the first day of at least 1. Without a value the gathering SHALL have no deadline. The last day to answer SHALL be the first day minus the number of days, so it moves with the first day. The deadline SHALL pass when the day after the last day to answer begins in the time zone of the instance.

#### Scenario: Last day to answer
- **WHEN** an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata stores `responseDeadlineDays` 7 and reports `lastDayToAnswer` `2027-03-07`

#### Scenario: Smallest deadline
- **WHEN** an organizer creates a gathering with the first day 14 March 2027 and a deadline of 1 day
- **THEN** Adunata reports `lastDayToAnswer` `2027-03-13`

#### Scenario: No deadline
- **WHEN** an organizer creates a gathering without `responseDeadlineDays`
- **THEN** Adunata stores it and reports `responseDeadlineDays` null, `lastDayToAnswer` null and `deadlinePassed` false

#### Scenario: Existing gatherings
- **WHEN** the migration runs on a database with gatherings
- **THEN** every existing gathering has no deadline

#### Scenario: Zero days
- **WHEN** an organizer sends `responseDeadlineDays` 0
- **THEN** Adunata answers with status 422 and the error code `invalid` on `responseDeadlineDays`

#### Scenario: Last day to answer is today
- **WHEN** today is 7 March 2027 in the time zone of the instance and an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata stores it and reports `deadlinePassed` false

#### Scenario: Last day to answer in the past
- **WHEN** today is 8 March 2027 in the time zone of the instance and an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays`

#### Scenario: Huge number of days
- **WHEN** an organizer sends `responseDeadlineDays` 2000000000
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays`

#### Scenario: Deadline has passed
- **WHEN** today is 8 March 2027 in the time zone of the instance and a stored gathering has the first day 14 March 2027 and a deadline of 7 days
- **THEN** the gathering reports `deadlinePassed` true and `begun` false

#### Scenario: Other change after the deadline
- **WHEN** the deadline of a gathering has passed and an organizer changes its title and sends the deadline and the first day unchanged
- **THEN** Adunata stores the change

#### Scenario: Moved first day after the deadline
- **WHEN** today is 8 March 2027, a gathering has the first day 14 March 2027 and a deadline of 7 days and an organizer moves the first day to 21 March 2027 with the same deadline
- **THEN** Adunata stores the change, reports `lastDayToAnswer` `2027-03-14` and `deadlinePassed` false

#### Scenario: Moving the deadline into the past
- **WHEN** today is 8 March 2027, a gathering has the first day 21 March 2027 and a deadline of 7 days and an organizer changes the deadline to 14 days
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays` and keeps the gathering as it was

#### Scenario: Removing a passed deadline
- **WHEN** the deadline of a gathering has passed and an organizer sends `responseDeadlineDays` null
- **THEN** Adunata stores the change and the gathering reports `deadlinePassed` false

#### Scenario: Weeks in the form
- **WHEN** an organizer has chosen 14 March 2027 as the first day, enters 2 and chooses the unit weeks
- **THEN** the calendar shows 28 February 2027 and the form sends `responseDeadlineDays` 14

#### Scenario: Day in the calendar
- **WHEN** an organizer has chosen 14 March 2027 as the first day and picks 7 March 2027 in the calendar of the deadline
- **THEN** the number shows 7 with the unit days and the form sends `responseDeadlineDays` 7

#### Scenario: Calendar of the deadline
- **WHEN** today is 1 March 2027 by the date of the browser, the first day is 14 March 2027 and an organizer opens the calendar of the deadline
- **THEN** 1 March and 13 March are enabled and 28 February and 14 March are disabled

#### Scenario: First day moves
- **WHEN** the first day is 14 March 2027 with a deadline of 7 days and the organizer changes the first day to 21 March 2027
- **THEN** the number stays 7 and the calendar shows 14 March 2027

#### Scenario: Empty number
- **WHEN** an organizer leaves the number of the deadline empty and saves
- **THEN** the form sends `responseDeadlineDays` null

### Requirement: Selectable days of the deadline calendar
The calendar of the deadline SHALL enable only the days from today by the date of the browser up to the day before the first day, and SHALL stay disabled without a first day.

#### Scenario: Enabled days
- **WHEN** an organizer opens the calendar of the deadline
- **THEN** only the days from today by the date of the browser up to the day before the first day are enabled

#### Scenario: No first day
- **WHEN** the form has no first day
- **THEN** the calendar of the deadline is disabled

### Requirement: Sentence about the last day to answer in the form
While the form has a first day and a number, a sentence SHALL name the last day to answer computed from the days in the form, followed by "After that, members can only decline.", in German "Danach können Mitglieder nur noch absagen." The calendar for the last day to answer SHALL stay.

#### Scenario: Sentence from the form
- **WHEN** an organizer enters 14 March 2027 as first day and 7 days as deadline
- **THEN** the form says "Last day to answer: Sun, March 7, 2027. After that, members can only decline.", in German "Letzter Tag für Antworten: So., 7. März 2027. Danach können Mitglieder nur noch absagen.", and the calendar shows 7 March 2027

#### Scenario: No number
- **WHEN** the number of the deadline is empty
- **THEN** the form shows no sentence about the last day to answer
