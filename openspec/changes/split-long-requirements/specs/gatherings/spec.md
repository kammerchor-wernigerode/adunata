## MODIFIED Requirements

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering.

#### Scenario: Second button only for a new gathering
- **WHEN** an organizer opens the form for a new gathering and then the form that changes a gathering
- **THEN** the first form shows "Save" followed by "Save & add another" and the second form shows "Save" without "Save & add another"

#### Scenario: Save and add another
- **WHEN** an organizer fills the form for a new gathering with title "Probenwochenende", location "Wernigerode", a description and the days 12 to 14 March 2027 and chooses "Save & add another"
- **THEN** Adunata stores the gathering, the form stays open with title, location and description unchanged, first and last day are empty, the focus is on the title and an element with `role="status"` reads the title and "Fri, March 12 – Sun, March 14, 2027" with a link to the page of the stored gathering

#### Scenario: Next save replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and then another one with different days the same way
- **THEN** the line names only the second gathering

#### Scenario: Refusal replaces the line
- **WHEN** an organizer stores a gathering with "Save & add another" and the next save with "Save & add another" is refused because the first day lies in the past
- **THEN** the line disappears, the form keeps every value, marks the first day and moves the focus to it

#### Scenario: Enter saves and opens the page
- **WHEN** an organizer fills the form for a new gathering and presses Enter in the title
- **THEN** Adunata stores the gathering and opens its page

#### Scenario: No double save
- **WHEN** a save runs after an organizer chose "Save & add another"
- **THEN** both "Save" and "Save & add another" are disabled until the save finishes

#### Scenario: List shows the stored gathering
- **WHEN** an organizer stores a gathering with "Save & add another" and opens the gathering list
- **THEN** the list shows the stored gathering among the upcoming gatherings

### Requirement: Deadline for responses
A gathering SHALL have an optional deadline for responses, stored as a whole number of days before the first day of at least 1. Without a value the gathering SHALL have no deadline. The last day to answer SHALL be the first day minus the number of days minus one day, so it moves with the first day. The deadline SHALL pass when the day after the last day to answer begins in the time zone of the instance.

#### Scenario: Last day to answer
- **WHEN** an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata stores `responseDeadlineDays` 7 and reports `lastDayToAnswer` `2027-03-06`

#### Scenario: Smallest deadline
- **WHEN** an organizer creates a gathering with the first day 14 March 2027 and a deadline of 1 day
- **THEN** Adunata reports `lastDayToAnswer` `2027-03-12`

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
- **WHEN** today is 6 March 2027 in the time zone of the instance and an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata stores it and reports `deadlinePassed` false

#### Scenario: Last day to answer in the past
- **WHEN** today is 7 March 2027 in the time zone of the instance and an organizer creates a gathering with the first day 14 March 2027 and a deadline of 7 days
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays`

#### Scenario: Huge number of days
- **WHEN** an organizer sends `responseDeadlineDays` 2000000000
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays`

#### Scenario: Deadline has passed
- **WHEN** today is 7 March 2027 in the time zone of the instance and a stored gathering has the first day 14 March 2027 and a deadline of 7 days
- **THEN** the gathering reports `deadlinePassed` true and `begun` false

#### Scenario: Other change after the deadline
- **WHEN** the deadline of a gathering has passed and an organizer changes its title and sends the deadline and the first day unchanged
- **THEN** Adunata stores the change

#### Scenario: Moved first day after the deadline
- **WHEN** today is 7 March 2027, a gathering has the first day 14 March 2027 and a deadline of 7 days and an organizer moves the first day to 21 March 2027 with the same deadline
- **THEN** Adunata stores the change, reports `lastDayToAnswer` `2027-03-13` and `deadlinePassed` false

#### Scenario: Moving the deadline into the past
- **WHEN** today is 7 March 2027, a gathering has the first day 21 March 2027 and a deadline of 7 days and an organizer changes the deadline to 14 days
- **THEN** Adunata answers with status 422 and the error code `deadlineInPast` on `responseDeadlineDays` and keeps the gathering as it was

#### Scenario: Removing a passed deadline
- **WHEN** the deadline of a gathering has passed and an organizer sends `responseDeadlineDays` null
- **THEN** Adunata stores the change and the gathering reports `deadlinePassed` false

#### Scenario: Weeks in the form
- **WHEN** an organizer has chosen 14 March 2027 as the first day, enters 2 and chooses the unit weeks
- **THEN** the calendar shows 27 February 2027 and the form sends `responseDeadlineDays` 14

#### Scenario: Day in the calendar
- **WHEN** an organizer has chosen 14 March 2027 as the first day and picks 6 March 2027 in the calendar of the deadline
- **THEN** the number shows 7 with the unit days and the form sends `responseDeadlineDays` 7

#### Scenario: Calendar of the deadline
- **WHEN** today is 1 March 2027 by the date of the browser, the first day is 14 March 2027 and an organizer opens the calendar of the deadline
- **THEN** 1 March and 12 March are enabled and 28 February and 13 March are disabled

#### Scenario: First day moves
- **WHEN** the first day is 14 March 2027 with a deadline of 7 days and the organizer changes the first day to 21 March 2027
- **THEN** the number stays 7 and the calendar shows 13 March 2027

#### Scenario: Empty number
- **WHEN** an organizer leaves the number of the deadline empty and saves
- **THEN** the form sends `responseDeadlineDays` null

## ADDED Requirements

### Requirement: Form after Save & add another
The button "Save & add another" SHALL store the gathering and keep the form open with its title, location and description, empty first and last day and the focus on the title.

#### Scenario: Form stays open after the second button
- **WHEN** an organizer chooses "Save & add another" for a valid new gathering
- **THEN** Adunata stores the gathering and keeps the form open with its title, location and description, empty first and last day and the focus on the title

### Requirement: Line for the stored gathering
The form SHALL then show a line, announced to screen readers, that names the title and the span of the stored gathering and links to its page. The line SHALL stay until the next save or refusal replaces it.

#### Scenario: Line names the stored gathering
- **WHEN** an organizer has stored a gathering with "Save & add another"
- **THEN** the form shows a line, announced to screen readers, that names the title and the span of the stored gathering and links to its page

#### Scenario: Line stays until replaced
- **WHEN** the form shows the line for a stored gathering
- **THEN** the line stays until the next save or refusal replaces it

### Requirement: Buttons disabled while a save runs
Both buttons SHALL be disabled while a save runs.

#### Scenario: Both buttons disabled during a save
- **WHEN** a save of a new gathering runs
- **THEN** the buttons "Save" and "Save & add another" are disabled

### Requirement: Refused save keeps the values
A refused save SHALL keep every value and mark the fields with either button.

#### Scenario: Refusal with either button
- **WHEN** a save of a new gathering is refused after the organizer chose "Save" or "Save & add another"
- **THEN** the form keeps every value and marks the fields

### Requirement: Deadline fields of the API
The API SHALL take and return the deadline as the field `responseDeadlineDays`. A gathering SHALL also report `lastDayToAnswer` as a date, or null without a deadline, and `deadlinePassed`, computed on the server like `begun`.

#### Scenario: Deadline in the request and the response
- **WHEN** an organizer sends a deadline for a gathering
- **THEN** the API takes it as the field `responseDeadlineDays` and returns it in that field

#### Scenario: Reported fields
- **WHEN** a gathering is read
- **THEN** it reports `lastDayToAnswer` as a date, or null without a deadline, and `deadlinePassed`, computed on the server like `begun`

### Requirement: Refuse a number of days below 1
Adunata SHALL refuse a number below 1 with the error code `invalid` on `responseDeadlineDays`.

#### Scenario: Number below 1 refused
- **WHEN** an organizer sends a number below 1 as `responseDeadlineDays`
- **THEN** Adunata refuses it with the error code `invalid` on `responseDeadlineDays`

### Requirement: Refuse a last day to answer in the past
Adunata SHALL refuse a last day to answer before today with the error code `deadlineInPast` on `responseDeadlineDays`, unless the gathering changes and its last day to answer equals the stored one. A number so large that the date cannot be computed SHALL count as a last day to answer before today.

#### Scenario: Last day before today refused
- **WHEN** an organizer creates a gathering, or changes a gathering so that its last day to answer differs from the stored one, and the new last day to answer lies before today
- **THEN** Adunata refuses it with the error code `deadlineInPast` on `responseDeadlineDays`

#### Scenario: Stored last day to answer stays valid
- **WHEN** a gathering changes and its last day to answer equals the stored one
- **THEN** Adunata does not refuse it for a last day to answer before today

#### Scenario: Number too large for a date
- **WHEN** an organizer sends a number so large that the date cannot be computed
- **THEN** it counts as a last day to answer before today

### Requirement: Remove the deadline
Removing the deadline SHALL always be valid.

#### Scenario: Removal accepted
- **WHEN** an organizer removes the deadline of a gathering
- **THEN** Adunata accepts the change

### Requirement: Deadline in the form
The form of the gathering SHALL offer the deadline as an optional number with the unit days or weeks and, next to it, a calendar for the last day to answer. A number in weeks SHALL count 7 days per week. Choosing a day in the calendar SHALL set the number in days. Changing the number or the unit SHALL move the day in the calendar. An empty number SHALL mean no deadline.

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
- **WHEN** the number is empty
- **THEN** the gathering has no deadline

### Requirement: Selectable days of the deadline calendar
The calendar of the deadline SHALL enable only the days from today by the date of the browser up to two days before the first day, and SHALL stay disabled without a first day.

#### Scenario: Enabled days
- **WHEN** an organizer opens the calendar of the deadline
- **THEN** only the days from today by the date of the browser up to two days before the first day are enabled

#### Scenario: No first day
- **WHEN** the form has no first day
- **THEN** the calendar of the deadline is disabled

### Requirement: Messages for deadline errors
The form SHALL show a translated message at the deadline for each error code.

#### Scenario: Message per error code
- **WHEN** Adunata answers with an error code on the deadline
- **THEN** the form shows a translated message for that code at the deadline

### Requirement: Components of the deadline fields
The number, the unit and the calendar of the deadline SHALL be shadcn components, reusing `Input`, `ToggleGroup` and `DatePicker`.

#### Scenario: Shadcn components
- **WHEN** the form shows the deadline
- **THEN** the number, the unit and the calendar are shadcn components that reuse `Input`, `ToggleGroup` and `DatePicker`

### Requirement: Deadline kept by Save & add another
"Save & add another" SHALL keep the number and the unit of the deadline.

#### Scenario: Number and unit stay
- **WHEN** an organizer chooses "Save & add another"
- **THEN** the form keeps the number and the unit of the deadline
