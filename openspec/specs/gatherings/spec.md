# gatherings Specification

## Purpose
Lets organizers describe the gatherings an ensemble meets for, such as a rehearsal weekend, a rehearsal camp during the week or a concert. Members can then be invited to them.

## Requirements

### Requirement: Gathering data
A gathering SHALL have a title, an ordered list of places, a first day and a last day. The description SHALL be optional. The last day SHALL NOT be before the first day. A first day equal to the last day SHALL be valid. A new first day SHALL NOT be before today in the time zone of the instance. When a gathering changes, this applies only if its first day differs from the stored one. The form SHALL offer only days that can be valid and SHALL move the last day along with the first day.

#### Scenario: Create a gathering
- **WHEN** an organizer creates a gathering with title, the places "Köln" and "Düsseldorf", first day and last day
- **THEN** Adunata stores the gathering with the places in this order and lists it among upcoming gatherings

#### Scenario: Last day before first day
- **WHEN** an organizer enters a last day that lies before the first day
- **THEN** Adunata rejects the gathering and marks the last day as invalid

#### Scenario: One-day gathering
- **WHEN** an organizer creates a gathering whose first day is today and whose last day equals the first day
- **THEN** Adunata stores the gathering

#### Scenario: New gathering starts in the past
- **WHEN** an organizer creates a gathering whose first day lies before today
- **THEN** Adunata rejects the gathering with the error code `firstDayInPast` on the first day and the form shows a translated message at the first day

#### Scenario: Changed first day in the past
- **WHEN** an organizer changes the first day of a gathering that has not ended to a day before today that differs from the stored first day
- **THEN** Adunata rejects the change with the error code `firstDayInPast` on the first day and keeps the gathering as it was

#### Scenario: Running gathering keeps its first day
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and sends that first day unchanged
- **THEN** Adunata stores the change

#### Scenario: Calendar of the first day
- **WHEN** an organizer opens the calendar of the first day
- **THEN** every day before today by the date of the browser is disabled, except the first day already chosen, and today is enabled

#### Scenario: Calendar of the last day
- **WHEN** an organizer has chosen 12 March as the first day and opens the calendar of the last day
- **THEN** every day before 12 March is disabled and 12 March is enabled

#### Scenario: Last day moves with the first day
- **WHEN** the first day is 12 March, the last day is 14 March and the organizer changes the first day to 15 March
- **THEN** the form shows 17 March as the last day

#### Scenario: Nothing moves without both days
- **WHEN** the last day is set, the first day is empty and the organizer chooses a first day
- **THEN** the last day stays as it was

### Requirement: Edit gatherings
An organizer SHALL be able to change every field of a gathering that has not ended. Existing responses SHALL keep their values when the span changes.

#### Scenario: Shorten a gathering
- **WHEN** an organizer moves the first day of a gathering one day later
- **THEN** Adunata keeps existing responses and marks each response whose period lies partly or wholly outside the new span

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled. Adunata SHALL inform every invited member by mail. The subject of that mail SHALL name the title and the span of the gathering, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering
- **THEN** Adunata sends every invited member a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

### Requirement: Cancellation mail content
The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Cancelled: ", in German "Abgesagt: ", and the title, a day strip with a dashed edge whose every weekday and every number is struck through on its own, then the greeting, the sentence that the gathering does not take place followed by "There is nothing more for you to do.", in German "Du musst nichts weiter tun.", and the sentence about the calendar file. Its plain text part SHALL carry the same content.

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, the heading "Cancelled: Probenwochenende", in German "Abgesagt: Probenwochenende", a day strip with a dashed edge in which the German "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and the German "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the struck cells "Fri", "12", "Sat", "13", "Sun" and "14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Legal links in the cancellation mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer cancels a gathering for a member whose language is German
- **THEN** both parts of the cancellation mail end with links labelled "Privacy notice", in German "Datenschutzerklärung", and "Imprint", in German "Impressum", to the two addresses, after the sentence about the calendar file

### Requirement: No button in the cancellation mail
The mail SHALL have no button.

#### Scenario: No button in the cancellation
- **WHEN** Adunata queues a cancellation mail
- **THEN** the HTML part holds no link to an invitation and no button

### Requirement: Cancelled invitation links
The invitation links of a cancelled gathering SHALL show that it is cancelled and accept no responses.

#### Scenario: Cancelled gathering takes no invitations
- **WHEN** an organizer tries to invite members to a cancelled gathering
- **THEN** Adunata refuses and explains that the gathering is cancelled

#### Scenario: Member opens a cancelled gathering
- **WHEN** a member opens the invitation link of a cancelled gathering
- **THEN** Adunata shows that the gathering is cancelled and offers no form

### Requirement: Gathering list
Adunata SHALL show organizers upcoming gatherings first, ordered by first day, and past gatherings separately. Adunata SHALL group past gatherings by the year of their first day, latest year first and latest gathering first within a year. Each year SHALL show its number of gatherings and SHALL open and close on its own. The client SHALL remember on the device which years the organizer opened or closed. A year without a remembered choice SHALL start open only if it is the latest year.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings

#### Scenario: Years in order
- **WHEN** an organizer opens the gathering list with past gatherings whose first days lie in 2024, 2025 and 2026
- **THEN** Adunata shows the years 2026, 2025 and 2024 in this order as headings below "Past", each with the number of its gatherings

#### Scenario: Only the latest year starts open
- **WHEN** an organizer opens the gathering list on a device that remembers no choice, with past gatherings in 2024 and 2025 and none in the current year
- **THEN** Adunata shows the gatherings of 2025 with the latest first and keeps 2024 closed

#### Scenario: Several years open at once
- **WHEN** the year 2025 is open and the organizer opens the year 2024
- **THEN** Adunata shows the gatherings of both years

#### Scenario: Close a year
- **WHEN** the organizer closes an open year
- **THEN** Adunata hides its gatherings and still shows the year with its number of gatherings

#### Scenario: Remember open years
- **WHEN** an organizer closes 2025, opens 2024, leaves the gathering list and comes back on the same device
- **THEN** Adunata shows 2025 closed and 2024 open

#### Scenario: New latest year
- **WHEN** the device remembers choices for 2024 and 2025 and a gathering in 2026 has ended since
- **THEN** Adunata shows 2026 open and 2024 and 2025 as remembered

#### Scenario: Gathering over New Year
- **WHEN** a past gathering runs from 30 December 2025 to 2 January 2026
- **THEN** Adunata lists it in the year 2025

#### Scenario: Number of gatherings
- **WHEN** a year holds one past gathering and another year holds two
- **THEN** Adunata shows "1 gathering" and "2 gatherings", in German "1 Treffen" and "2 Treffen"

#### Scenario: Failure while loading
- **WHEN** the request for the gathering list fails
- **THEN** the page shows an alert of the kind error in place of the sections

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list without past gatherings
- **THEN** Adunata shows no year below "Past" and shows the message it shows for an empty section

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline. A cancelled gathering SHALL show the label "Cancelled", in German "Abgesagt", and one sentence with the number of members invited, never a tally bar.

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 members were invited
- **THEN** its row shows the label "Cancelled", in German "Abgesagt", with a dashed edge, no tally bar and "3 invitees were told of the cancellation.", in German "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Row with responses
- **WHEN** an upcoming gathering has 18 accepted, 3 tentative, 6 declined and 4 pending invitations and its last day to answer is 25 February 2027
- **THEN** its row shows a date block, the title as a link, the location, a tally bar, "18 yes, 3 maybe, 6 no, 4 pending", in German "18 Ja, 3 vielleicht, 6 Nein, 4 offen", and "Answers until 02/25/2027", in German "Antworten bis 25.02.2027"

#### Scenario: Deadline passed
- **WHEN** the last day to answer of an upcoming gathering with invitations has passed
- **THEN** its row reads "The deadline has passed.", in German "Die Frist ist abgelaufen.", below the counts

#### Scenario: No deadline or past gathering
- **WHEN** an upcoming gathering with invitations has no deadline, or a gathering with invitations is past
- **THEN** its row shows the counts and no note about the deadline

#### Scenario: No invitations
- **WHEN** a gathering that is not cancelled has no invitations
- **THEN** its row reads "Nobody invited yet.", in German "Noch niemand eingeladen.", and shows no tally bar

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one invitation, or none
- **THEN** its row reads "One invited person was told of the cancellation." or "Nobody was invited.", in German "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

### Requirement: Page actions of gatherings
The gathering list SHALL offer "Create gathering" and the page of a gathering SHALL offer "Edit gathering" as the page action in the page header. The page action SHALL sit at the top right on the line of the main heading, outside the heading. When heading and action do not fit on one line, the action SHALL wrap below the heading. The page of a gathering that is cancelled or has ended SHALL offer no page action.

#### Scenario: Create gathering in the header
- **WHEN** an organizer opens the gathering list
- **THEN** the link "Create gathering" is the first control after the main heading outside the heading. The heading still names the page and the browser tab

#### Scenario: Edit gathering in the header
- **WHEN** an organizer opens a gathering that is neither cancelled nor ended
- **THEN** the link "Edit gathering" is the first control after the main heading outside the heading. Span, location and description follow below the header

#### Scenario: No edit for an ended or cancelled gathering
- **WHEN** an organizer opens a gathering that has ended or is cancelled
- **THEN** the page shows no link "Edit gathering"

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering.

#### Scenario: Second button only for a new gathering
- **WHEN** an organizer opens the form for a new gathering and then the form that changes a gathering
- **THEN** the first form shows "Save" followed by "Save & add another" and the second form shows "Save" without "Save & add another"

#### Scenario: Save and add another
- **WHEN** an organizer fills the form for a new gathering with title "Probenwochenende", the place "Wernigerode", a description and the days 12 to 14 March 2027 and chooses "Save & add another"
- **THEN** Adunata stores the gathering, the form stays open with title, places and description unchanged, first and last day are empty, the focus is on the title and an element with `role="status"` reads the title and "Fri, March 12 – Sun, March 14, 2027" with a link to the page of the stored gathering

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

### Requirement: Calendar file with the cancellation mail
The cancellation mail SHALL carry the calendar file of the cancelled gathering as the attachment `gathering.ics`, built the same way as the file of the response page and showing the gathering after the cancellation. Both the plain text part and the HTML part SHALL say in one sentence in the member's language that the attached file marks the entry in the calendar as cancelled. The mail SHALL hold no sentence about answering.

#### Scenario: Cancellation of an unchanged gathering
- **WHEN** an organizer cancels a gathering that was never changed and whose invitation mail carried `SEQUENCE:0`
- **THEN** each cancellation mail carries a calendar file with the same `UID`, `STATUS:CANCELLED` and `SEQUENCE:1`

#### Scenario: Sentence in English
- **WHEN** Adunata queues a cancellation mail for a member whose language is English
- **THEN** the plain text part and the HTML part each hold the English sentence that the attached file marks the entry in the calendar as cancelled

### Requirement: Form after Save & add another
The button "Save & add another" SHALL store the gathering and keep the form open with its title, every place in its order and its description, empty first and last day and the focus on the title.

#### Scenario: Form stays open after the second button
- **WHEN** an organizer chooses "Save & add another" for a valid new gathering with the places "Köln" and "Düsseldorf"
- **THEN** Adunata stores the gathering and keeps the form open with its title, the entries "Köln" and "Düsseldorf" in this order and its description, empty first and last day and the focus on the title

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

### Requirement: Counts in the gathering list API
The response of `GET /api/gatherings` SHALL carry for each gathering in `upcoming` and `past` the gathering and its counts `accepted`, `tentative`, `declined` and `pending`. An invitation without a response SHALL count as pending, as in the totals of the overview. The sum of the four counts SHALL be the number of invitations of the gathering. Reading, creating and changing a single gathering SHALL keep their response.

#### Scenario: Counts match the overview
- **WHEN** a gathering has 5 accepted, 2 tentative, 2 declined and 5 invitations without a response
- **THEN** its entry in `GET /api/gatherings` carries the counts 5, 2, 2 and 5, the same as the totals of its overview

#### Scenario: No invitations
- **WHEN** a gathering has no invitations
- **THEN** its entry carries four counts of 0

#### Scenario: Single gathering unchanged
- **WHEN** an organizer reads a gathering with `GET /api/gatherings/{id}`
- **THEN** the response carries no counts

### Requirement: Places of a gathering
The API SHALL carry the places of a gathering as the list of texts `places` in `Gathering`, `GatheringInput` and `InvitedGathering`, in the order the organizer entered them. Adunata SHALL trim each place and SHALL neither drop nor reorder a place.

#### Scenario: Order kept
- **WHEN** an organizer stores the places " Düsseldorf " and "Köln"
- **THEN** the API returns `places` as `["Düsseldorf", "Köln"]`

### Requirement: Validation of the places
Adunata SHALL refuse a list with the error at the field `places` and the code `required` when the list is empty or a place is empty after trimming, `tooLong` when a place has more than 200 characters after trimming, `comma` when a place holds a comma, `duplicate` when two places are equal without regard to case and `tooMany` when the list holds more than 20 places. The rule on commas SHALL live in the validation of the server, not in the database.

#### Scenario: Empty list
- **WHEN** an organizer stores a gathering with `places` `[]`
- **THEN** Adunata refuses it with status 422 and the code `required` at the field `places`

#### Scenario: Place with a comma
- **WHEN** an organizer stores a gathering with the place "Köln, Dom"
- **THEN** Adunata refuses it with the code `comma` at the field `places`

#### Scenario: Place too long
- **WHEN** an organizer stores a place of 201 characters
- **THEN** Adunata refuses it with the code `tooLong` at the field `places`

#### Scenario: Same place twice
- **WHEN** an organizer stores the places "Köln" and "köln"
- **THEN** Adunata refuses it with the code `duplicate` at the field `places`

#### Scenario: Too many places
- **WHEN** an organizer stores 21 places
- **THEN** Adunata refuses it with the code `tooMany` at the field `places`, and 20 places are stored

### Requirement: Stored locations become places
Upgrading an instance SHALL turn the location of every stored gathering into a list with that one place, unchanged. Adunata SHALL split no stored text. A stored place with a comma SHALL load unchanged and SHALL be refused with the code `comma` on the next save of its gathering.

#### Scenario: Location with separators
- **WHEN** an instance with a gathering at "Köln / Düsseldorf" is upgraded
- **THEN** the gathering has the one place "Köln / Düsseldorf"

#### Scenario: Location with a comma
- **WHEN** an instance with a gathering at "Music academy, Springfield" is upgraded and an organizer saves the gathering unchanged
- **THEN** the form showed one entry "Music academy, Springfield" and Adunata refuses the save with the code `comma` at the field `places`

### Requirement: Field of the places
The form of a gathering SHALL show the places in one field labelled "Places", in German "Orte", with one entry per place followed by a text input, and the hint "Separate several places with a comma or Enter.", in German "Mehrere Orte trennst du mit Komma oder Enter.", below it. The field SHALL offer no selection and no suggestions.

#### Scenario: Two places
- **WHEN** an organizer opens the form of a gathering at "Köln" and "Düsseldorf" in German
- **THEN** the field "Places", in German "Orte", shows the entries "Köln" and "Düsseldorf" in this order, an empty input and the hint below

### Requirement: Entries of the field of the places
An entry SHALL show the name of the place as a button named "Change <place>", in German "<place> ändern", and a button that removes it named "Remove <place>", in German "<place> entfernen". A long name SHALL wrap inside its entry, and the page SHALL never scroll sideways.

#### Scenario: Long name at 390 px
- **WHEN** a place of 200 characters without spaces is shown at a width of 390 px
- **THEN** the name wraps inside its entry and the page has no horizontal scrollbar

### Requirement: Entering places
A comma or the Enter key SHALL turn the typed text into an entry at the end of the list. Pasted text with commas SHALL give one entry per part, in order, without empty parts. Leaving the input SHALL turn the typed text into an entry, after the pointer is released when a pointer caused it. Saving with either button SHALL first turn the typed text into an entry. The window losing the focus SHALL NOT turn it into an entry. Enter with typed text SHALL NOT save the form.

#### Scenario: Comma ends a place
- **WHEN** an organizer types "Köln,"
- **THEN** the field shows the entry "Köln" and an empty input

#### Scenario: Paste
- **WHEN** an organizer pastes "Köln, Düsseldorf,, Halle (Saale), köln"
- **THEN** the field shows the entries "Köln", "Düsseldorf" and "Halle (Saale)" in this order and no message

#### Scenario: Typed text when saving
- **WHEN** an organizer types "Halle" without a comma and chooses "Save" or "Save & add another"
- **THEN** the stored gathering has "Halle" as its last place

#### Scenario: Click below the field
- **WHEN** an organizer has typed "Halle" and clicks "Save & add another"
- **THEN** the click reaches the button and the stored gathering has "Halle" as its last place

### Requirement: Changing places
The Backspace key in the empty input SHALL open the last entry as text in the input. A click or a tap on the name of an entry, or the keyboard on its button, SHALL open that entry as text in the input, and the changed place SHALL return to its old position. Removing an entry SHALL move the focus to the button that removes the next entry, or the previous when it was the last. Without an entry left the focus SHALL move to the input when the keyboard removed it and to the field otherwise.

#### Scenario: Backspace
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer presses Backspace in the empty input
- **THEN** the field holds the entry "Köln" and the input holds "Düsseldorf"

#### Scenario: Replace the only place
- **WHEN** the field holds "Köln", the organizer clicks its name, replaces the text by "Bonn" and presses Enter
- **THEN** the field holds the one entry "Bonn"

#### Scenario: Change the first of two
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer opens "Köln", changes it to "Bonn" and presses Enter
- **THEN** the field holds "Bonn" and "Düsseldorf" in this order

#### Scenario: Remove with the keyboard
- **WHEN** the field holds "Köln" and "Düsseldorf" and the organizer removes "Köln" with the keyboard
- **THEN** the field holds "Düsseldorf" and the focus is on the button "Remove Düsseldorf", in German "Düsseldorf entfernen"

#### Scenario: Remove the last entry by pointer
- **WHEN** the field holds only "Köln" and the organizer removes it with a click
- **THEN** the focus is on the field and not on the input

### Requirement: Duplicate places in the form
The field SHALL not add a place that the list already holds without regard to case. The typed text SHALL stay in the input and a line below the hint SHALL read "<place> is already in the list.", in German "<place> steht schon in der Liste.", in the muted text colour and without a status colour, until the organizer types again.

#### Scenario: Duplicate typed
- **WHEN** the field holds "Köln" and the organizer types "köln" and presses Enter
- **THEN** the field still holds one entry, the input holds "köln" and the line reads "köln is already in the list.", in German "köln steht schon in der Liste."

#### Scenario: Line goes away
- **WHEN** the line about a duplicate shows and the organizer types a letter
- **THEN** the line is gone

### Requirement: Places for screen readers
The list of entries SHALL be named "Chosen places", in German "Gewählte Orte". The input SHALL be described by the hint and by the sentence "Backspace in the empty field opens the last place for changes.", in German "Die Rücktaste im leeren Feld öffnet den letzten Ort zum Ändern." Adding places SHALL be announced in an element with `role="status"` as "<places> added.", in German "<places> hinzugefügt."

#### Scenario: Added
- **WHEN** an organizer adds "Köln" in German
- **THEN** the status element reads "Köln added.", in German "Köln hinzugefügt."

### Requirement: Announcements of the places
Every other change SHALL be announced in the same element with `role="status"`: "<place> removed.", in German "<place> entfernt.", "<place> opened for changes.", in German "<place> zum Ändern geöffnet.", and the line about a duplicate.

#### Scenario: Removed
- **WHEN** an organizer removes "Köln" in English
- **THEN** the status element reads "Köln removed."

### Requirement: Errors of the field of the places
The field of the places SHALL show a refusal of the server as the other fields of the form do, with an edge in the error colour and the message below. A refused save with an error at `places` SHALL move the focus to the input of the places. The code `required` SHALL read "Enter at least one place.", in German "Gib mindestens einen Ort an."

#### Scenario: Save without a place
- **WHEN** an organizer saves a gathering with an empty field of the places
- **THEN** the field shows "Enter at least one place.", in German "Gib mindestens einen Ort an.", with the error edge and the focus is on the input of the places

### Requirement: Messages of the places
The other codes at the field `places` SHALL read: `tooLong` "A place has at most 200 characters.", `comma` "A place holds no comma. Open it and separate the places with Enter.", `duplicate` "Each place may appear only once." and `tooMany` "A gathering has at most 20 places.", in German "Ein Ort hat höchstens 200 Zeichen.", "Ein Ort enthält kein Komma. Öffne ihn und trenne die Orte mit Enter.", "Jeder Ort darf nur einmal vorkommen." and "Ein Treffen hat höchstens 20 Orte."

#### Scenario: Stored place with a comma
- **WHEN** an organizer saves a gathering whose stored place is "Music academy, Springfield"
- **THEN** the field shows "A place holds no comma. Open it and separate the places with Enter.", in German "Ein Ort enthält kein Komma. Öffne ihn und trenne die Orte mit Enter.", and keeps the entry

### Requirement: Joined places
Every page and every mail that names the place of a gathering SHALL show its places joined as a list in the language of the reader: German joins the last two with " und " and the others with ", ", English joins two with " and " and three or more with ", " and ", and " before the last.

#### Scenario: German
- **WHEN** a gathering has the places "Köln", "Düsseldorf" and "Halle"
- **THEN** a German page and a German mail show "Köln, Düsseldorf und Halle"

#### Scenario: English
- **WHEN** the same gathering is shown in English
- **THEN** page and mail show "Köln, Düsseldorf, and Halle", and with only "Köln" and "Düsseldorf" they show "Köln and Düsseldorf"

### Requirement: Where places are joined
Pages and mails SHALL give the same text for the same list and language. The gathering list, the overview of a gathering, the response page and the place line and cancellation sentence of the mails are such places. Text of a place SHALL stay escaped in the HTML of mails.

#### Scenario: Response page
- **WHEN** a member whose language is German opens the personal link of a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** the italic line reads "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Köln" and "Düsseldorf" from 12 to 14 March 2027 and a member's language is German
- **THEN** both parts read "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Köln und Düsseldorf, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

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
The deadline of the form SHALL carry the legend "Deadline for responses", in German "Frist für Antworten", the question "How long before the first day does the deadline end?", in German "Wie lange vor dem ersten Tag endet die Frist?", and below the number the hint "Leave it empty for no deadline.", in German "Leer heißt keine Frist."

#### Scenario: Narrow screen
- **WHEN** the form is 390 px wide with the text enlarged to 200 %
- **THEN** the fields of the deadline wrap and the page does not scroll sideways

### Requirement: Sentence about the last day to answer in the form
While the form has a first day and a number, a sentence SHALL name the last day to answer computed from the days in the form, followed by "After that, members can only decline.", in German "Danach können Mitglieder nur noch absagen." The calendar for the last day to answer SHALL stay.

#### Scenario: Sentence from the form
- **WHEN** an organizer enters 14 March 2027 as first day and 7 days as deadline
- **THEN** the form says "Last day to answer: Sat, March 6, 2027. After that, members can only decline.", in German "Letzter Tag für Antworten: Sa., 6. März 2027. Danach können Mitglieder nur noch absagen.", and the calendar shows 6 March 2027

#### Scenario: No number
- **WHEN** the number of the deadline is empty
- **THEN** the form shows no sentence about the last day to answer
