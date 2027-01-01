# gatherings Specification

## Purpose
Lets organizers describe the gatherings an ensemble meets for, such as a rehearsal weekend, a rehearsal camp during the week or a concert. Members can then be invited to them.

## Requirements

### Requirement: Gathering data
A gathering SHALL have a title, an ordered list of places that may be empty, a first day and a last day. The description SHALL be optional. A gathering SHALL lie in no project, in one or in several. The last day SHALL NOT be before the first day. A first day equal to the last day SHALL be valid.

#### Scenario: Create a gathering
- **WHEN** an organizer creates a gathering with title, the places "Köln" and "Düsseldorf", first day and last day
- **THEN** Adunata stores the gathering with the places in this order and lists it among upcoming gatherings

#### Scenario: Gathering in two projects
- **WHEN** an organizer creates a gathering with the projects Weihnachtsoratorium and Passion ticked
- **THEN** Adunata stores the gathering in both projects and reads both with the gathering

#### Scenario: Last day before first day
- **WHEN** an organizer enters a last day that lies before the first day
- **THEN** Adunata rejects the gathering and marks the last day as invalid

#### Scenario: One-day gathering
- **WHEN** an organizer creates a gathering whose first day is today and whose last day equals the first day
- **THEN** Adunata stores the gathering

#### Scenario: Create a gathering without a place
- **WHEN** an organizer creates a gathering with title, first day and last day and leaves the places empty
- **THEN** Adunata stores the gathering without a place and lists it among upcoming gatherings

### Requirement: First day of a gathering
A new first day SHALL NOT be before today in the time zone of the instance. When a gathering changes, this applies only if its first day differs from the stored one.

#### Scenario: New gathering starts in the past
- **WHEN** an organizer creates a gathering whose first day lies before today
- **THEN** Adunata rejects the gathering with the error code `firstDayInPast` on the first day and the form shows a translated message at the first day

#### Scenario: Changed first day in the past
- **WHEN** an organizer changes the first day of a gathering that has not ended to a day before today that differs from the stored first day
- **THEN** Adunata rejects the change with the error code `firstDayInPast` on the first day and keeps the gathering as it was

#### Scenario: Running gathering keeps its first day
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and sends that first day unchanged
- **THEN** Adunata stores the change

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

### Requirement: Edit gatherings
An organizer SHALL be able to change every field of a gathering that has not ended. Existing responses SHALL keep their values when the span changes. A save that changes the days, the times, the places or a mark of a gathering SHALL ask the organizer about a mail to the members first, as the capability `gathering-changes` describes.

#### Scenario: Shorten a gathering
- **WHEN** an organizer moves the first day of a gathering one day later
- **THEN** Adunata keeps existing responses and marks each response whose period lies partly or wholly outside the new span

#### Scenario: New day for a gathering with a member to tell
- **WHEN** an organizer moves the first day of a gathering at which a notified member accepted and the save holds no decision about the mail
- **THEN** Adunata stores nothing and answers with status 409, as "Question before the save" of `gathering-changes` describes

### Requirement: Cancel gatherings
An organizer SHALL be able to cancel a gathering that has not ended. A cancelled gathering SHALL stay visible to organizers as cancelled until an organizer deletes it. Adunata SHALL inform by mail every member who has a notified invitation at the gathering and every member to whom a mail of a project named the gathering, also an inactive one, once per member, and no member who is taken out there. A member who is neither notified nor named SHALL get no mail.

#### Scenario: Not notified member gets no cancellation
- **WHEN** an organizer cancels a gathering with one notified and one not notified invitation, and no mail of a project named the gathering to the member of the second one
- **THEN** Adunata queues the cancellation mail for the notified member only

#### Scenario: Notified inactive member gets the cancellation
- **WHEN** an organizer cancels a gathering in a project at which a notified member stands who was deactivated since
- **THEN** Adunata queues the cancellation mail for that member

#### Scenario: Asked member gets the cancellation
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering "Probenwochenende" to the asked member Clara, who has no invitation there, and an organizer cancels "Probenwochenende"
- **THEN** the outbox holds one new mail for Clara that belongs to her as a member and carries no reference, the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and the calendar file that the cancellation mail of a notified member at the gathering carries

#### Scenario: Named member with an invitation that is not notified
- **WHEN** a mail of a project named the gathering to Clara, her invitation there is not notified and not taken out, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara without a reference

#### Scenario: One mail per member
- **WHEN** mails of two projects named the gathering to Clara, a mail of a project named it to Mia, who also has a notified invitation there, and an organizer cancels the gathering
- **THEN** the outbox holds exactly one new cancellation mail for Clara and exactly one for Mia, and Mia's mail carries the reference of her invitation

#### Scenario: Taken out member gets no cancellation
- **WHEN** a mail of a project named the gathering to Clara, she is taken out at the gathering, whether by hand or by leaving a line-up, and an organizer cancels the gathering
- **THEN** the outbox holds no new mail for Clara

#### Scenario: Inactive asked member gets the cancellation
- **WHEN** a mail of a project named the gathering to Clara, she was deactivated since, and an organizer cancels the gathering
- **THEN** the outbox holds one new cancellation mail for Clara

#### Scenario: Gathering left the project after the mail
- **WHEN** a mail of the project "Weihnachtsoratorium 2027" named the gathering to Clara, the gathering then left that project and an organizer cancels it
- **THEN** the outbox holds one new cancellation mail for Clara

### Requirement: Subject of the cancellation mail
The subject of the mail that informs of a cancellation SHALL name the title and the span of a gathering without times, or the times of a gathering with times as "Times in the cancellation mail" says, separated by a comma, with the same prefix as the browser tab of a cancelled response page.

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels a gathering without times
- **THEN** Adunata sends every member it informs a mail in the member's language that names the cancelled gathering, and its subject reads `<prefix>: <title>, <span>` with the span in the member's language, for example `Cancelled: Probenwochenende, March 12–14, 2027`, in German `Abgesagt: Probenwochenende, 12.–14. März 2027`

### Requirement: Cancellation mail content
The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Cancelled: ", in German "Abgesagt: ", and the title, a day strip, then the greeting, the sentence that the gathering does not take place, which names title and span and in German no place, followed by "There is nothing more for you to do.", in German "Du musst nichts weiter tun.", and the sentence about the calendar file. Its plain text part SHALL carry the same content.

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, the heading "Cancelled: Probenwochenende", in German "Abgesagt: Probenwochenende", a day strip with a dashed edge in which the German "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and the German "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the struck cells "Fri", "12", "Sat", "13", "Sun" and "14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Legal links in the cancellation mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer cancels a gathering for a member whose language is German
- **THEN** both parts of the cancellation mail end with links labelled "Privacy notice", in German "Datenschutzerklärung", and "Imprint", in German "Impressum", to the two addresses, after the sentence about the calendar file

### Requirement: Day strip of the cancellation mail
The day strip of the cancellation mail SHALL have a dashed edge. Every weekday and every number in it SHALL be struck through on its own.

#### Scenario: Struck days

- **WHEN** an organizer cancels a gathering from 12 to 14 March 2027 and a member's language is English
- **THEN** the day strip of the mail has a dashed edge, and "Fri", "12", "Sat", "13", "Sun" and "14" are each struck through on their own

### Requirement: Project line of the cancellation mail
For a gathering in one or more projects the head of both parts SHALL end with the line "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, below the full date, as the invitation mail shows it.

#### Scenario: Cancellation of a gathering in a project
- **WHEN** an organizer cancels the gathering "Probenwochenende Frühjahr" at Kloster Drübeck from 12 to 14 March 2027, which lies in the project "Weihnachtsoratorium 2027", for the member Mehmet whose language is English
- **THEN** the plain text part starts with the lines "Kloster Drübeck, March 2027", "Cancelled: Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027" and "Part of Weihnachtsoratorium 2027", followed by an empty line and "Hello Mehmet,"
- **AND** the HTML part shows "Part of Weihnachtsoratorium 2027" after the full date and before the greeting as a paragraph with `class="muted"` in 14 px, and holds no link to a project
- **AND** a member whose language is German gets the German texts instead: the place line "Kloster Drübeck, March 2027", in German "Kloster Drübeck, März 2027", the heading "Cancelled: Probenwochenende Frühjahr", in German "Abgesagt: Probenwochenende Frühjahr", the full date "Friday, March 12 to Sunday, March 14, 2027", in German "Freitag, 12. bis Sonntag, 14. März 2027", the fourth line "Part of Weihnachtsoratorium 2027", in German "Teil des Projekts Weihnachtsoratorium 2027", and the greeting after the empty line "Hello Mehmet,", in German "Hallo Mehmet,"

#### Scenario: Cancellation of a gathering without a project
- **WHEN** an organizer cancels a gathering that lies in no project
- **THEN** neither part of the mail holds "Part of", in German "Teil des Projekts" or "Teil der Projekte", and the plain text part follows the full date with an empty line and the greeting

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
Adunata SHALL show organizers the gathering list in the order "By project" or "By date", as the choice "Order" holds. Without a project the list SHALL stand by date. "Empty gathering list" describes the list without any gathering and any project.

#### Scenario: No project
- **WHEN** an organizer opens the gathering list while no project but an upcoming and a past gathering exist, also on a device that remembers "By date" or "By project"
- **THEN** the page shows no choice "Order" and no section "Current projects" and shows "Upcoming" and "Past" as the list by date

### Requirement: Sections of the gathering list by date
By date, Adunata SHALL show the current projects as "Current projects in the list by date" describes, then upcoming gatherings, ordered by first day, and then past gatherings separately. Without an upcoming gathering the section "Upcoming", in German "Kommende", SHALL read "No upcoming gatherings.", in German "Keine kommenden Treffen." Without a past one the section "Past", in German "Vergangene", SHALL be left out.

#### Scenario: Gathering has ended
- **WHEN** the last day of a gathering has passed
- **THEN** Adunata lists the gathering among past gatherings of the list by date

#### Scenario: No past gatherings
- **WHEN** an organizer opens the gathering list by date without past gatherings
- **THEN** the page shows "Upcoming" and no section "Past"

### Requirement: Past years of the gathering list
Adunata SHALL group past gatherings by the year of their first day, latest year first and latest gathering first within a year. Each year SHALL show its number of gatherings and SHALL open and close on its own.

#### Scenario: Years in order
- **WHEN** an organizer opens the gathering list by date with past gatherings whose first days lie in 2024, 2025 and 2026
- **THEN** Adunata shows the years 2026, 2025 and 2024 in this order as headings below "Past", each with the number of its gatherings

#### Scenario: Several years open at once
- **WHEN** the year 2025 of the list by date is open and the organizer opens the year 2024
- **THEN** Adunata shows the gatherings of both years

#### Scenario: Close a year
- **WHEN** the organizer closes an open year of the list by date
- **THEN** Adunata hides its gatherings and still shows the year with its number of gatherings

#### Scenario: Gathering over New Year
- **WHEN** a past gathering runs from 30 December 2025 to 2 January 2026
- **THEN** the list by date lists it in the year 2025

#### Scenario: Number of gatherings
- **WHEN** a year of the list by date holds one past gathering and another year holds two
- **THEN** Adunata shows "1 gathering" and "2 gatherings", in German "1 Treffen" and "2 Treffen"

### Requirement: Remembered years of the gathering list
The client SHALL remember on the device which years of the list by date the organizer opened or closed. A year without a remembered choice SHALL start open only if it is the latest year.

#### Scenario: Only the latest year starts open
- **WHEN** an organizer opens the gathering list by date on a device that remembers no choice, with past gatherings in 2024 and 2025 and none in the current year
- **THEN** Adunata shows the gatherings of 2025 with the latest first and keeps 2024 closed

#### Scenario: Remember open years
- **WHEN** an organizer closes 2025 and opens 2024 in the list by date, leaves the gathering list and comes back on the same device
- **THEN** Adunata shows 2025 closed and 2024 open

#### Scenario: New latest year
- **WHEN** the device remembers choices for 2024 and 2025 of the list by date and a gathering in 2026 has ended since
- **THEN** Adunata shows 2026 open and 2024 and 2025 as remembered

### Requirement: Head actions of the gathering list
"Create project" and "Create gathering" SHALL stand in the head of the page in both orders. "Empty gathering list" names the one exception.

#### Scenario: Actions in both orders
- **WHEN** an organizer with one project opens the gathering list by project and then chooses "By date"
- **THEN** the head of the page shows "Create project" and "Create gathering" in both orders, in German "Projekt anlegen" and "Treffen anlegen"

### Requirement: Failed load of the gathering list
A failed load SHALL show an error alert in place of the sections.

#### Scenario: Failure while loading
- **WHEN** the request for the gathering list fails
- **THEN** the page shows an alert of the kind error in place of the sections and shows no choice "Order"

### Requirement: Rows of the gathering list
Each row SHALL show a date block, the title as a link, the location if the gathering has a place and the state of the responses: for a gathering with invitations that is not cancelled, a tally bar and the counts accepted, tentative, declined and pending as text, and for an upcoming one the note about the deadline.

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

#### Scenario: Row without a place
- **WHEN** the list by date holds a gathering without a place that lies in a project
- **THEN** its row shows no line for the location, neither empty nor with a text in its stead, and the line that names the project stands directly below the title, or below the times of a gathering with times

### Requirement: Cancelled gathering in a row
A cancelled gathering SHALL show the label "Cancelled", in German "Abgesagt", and one sentence with the number of invited members who were notified and so received the cancellation, never a tally bar. A cancelled gathering with invitations but none notified SHALL read "Nobody was told of the cancellation.", in German "Niemand hat eine Absage bekommen."

#### Scenario: Cancelled gathering in a year
- **WHEN** an open year holds a cancelled past gathering to which 3 notified members were invited
- **THEN** its row shows the label "Cancelled", in German "Abgesagt", with a dashed edge, no tally bar and "3 invitees were told of the cancellation.", in German "3 Eingeladene haben eine Absage bekommen."

#### Scenario: Cancelled with one or no invitee
- **WHEN** a cancelled gathering had one notified invitation, or no invitation
- **THEN** its row reads "One invited person was told of the cancellation." or "Nobody was invited.", in German "Eine eingeladene Person hat eine Absage bekommen." or "Niemand war eingeladen."

#### Scenario: Cancelled with members who were not notified
- **WHEN** a cancelled gathering in a project had 5 invitations, 2 of them notified
- **THEN** its row reads "2 invitees were told of the cancellation."

#### Scenario: Cancelled without a notified member
- **WHEN** a cancelled gathering in a project had 5 invitations and none was notified
- **THEN** its row reads "Nobody was told of the cancellation.", in German "Niemand hat eine Absage bekommen."

### Requirement: Other projects in a row
A row in the group of a project SHALL name the other projects of its gathering below the location, muted in small text, as "also in Passion", in German "auch im Projekt Passion", with several names, in German after "auch in den Projekten", by name ignoring case and joined as places are joined.

#### Scenario: Also in another project
- **WHEN** a gathering lies in the projects Weihnachtsoratorium and Passion and the organizer looks at its row in the group of Weihnachtsoratorium
- **THEN** the row reads "also in Passion", in German "auch im Projekt Passion", below the location, and shows no "Part of", in German "Teil des Projekts" or "Teil der Projekte"

#### Scenario: Also in two other projects
- **WHEN** a gathering lies in the projects Weihnachtsoratorium, passion and Johannes and the organizer looks at its row in the group of Weihnachtsoratorium
- **THEN** the row reads "also in Johannes and passion", in German "auch in den Projekten Johannes und passion"

### Requirement: Part of line in a row
In the list by date, upcoming and past, a row of a gathering in one or more projects SHALL show "Part of {names}", in German "Teil des Projekts {names}" for one project and "Teil der Projekte {names}" for several, below the location, muted in small text and without a link, as "Project line on pages about a gathering" and "Names in the project line" of `user-interface` describe the line.

#### Scenario: Row of a gathering in projects
- **WHEN** an organizer opens the gathering list by date with an upcoming gathering in the projects "Weihnachtsoratorium 2027" and "Passion 2028" and an open past year with a gathering in the project "Passion 2028"
- **THEN** the upcoming row shows "Part of Passion 2028 and Weihnachtsoratorium 2027", in German "Teil der Projekte Passion 2028 und Weihnachtsoratorium 2027", below the location, muted in small text and without a link
- **AND** the past row shows "Part of Passion 2028", in German "Teil des Projekts Passion 2028", below the location

#### Scenario: Row of a gathering without a project
- **WHEN** the gathering list by date shows a gathering that lies in no project
- **THEN** its row shows no "Part of", in German "Teil des Projekts" or "Teil der Projekte"

### Requirement: Rows without a part of line
A row that stands under a project, in the group of a project or on the page of a project, SHALL never show "Part of". A row of the section "Without project" SHALL name no project.

#### Scenario: Row under a project
- **WHEN** an organizer opens the page of the project "Weihnachtsoratorium 2027" with a gathering that also lies in "Passion 2028"
- **THEN** the row of that gathering reads "also in Passion 2028", in German "auch im Projekt Passion 2028", below the location and shows no "Part of", in German "Teil des Projekts" or "Teil der Projekte"

### Requirement: Page actions of gatherings
The gathering list SHALL offer "Create project", in German "Projekt anlegen", with the variant `outline`, followed by "Create gathering", in German "Treffen anlegen", with the variant `primary`, as the page actions in the page header. Both SHALL stand also without any project, as long as a gathering exists. "Empty gathering list" says where they stand without either. The page of a gathering SHALL offer "Edit gathering" as the page action in the page header.

#### Scenario: Create project opens the form
- **WHEN** an organizer chooses "Create project" on the gathering list
- **THEN** the form of a new project opens at `/projects/new`

#### Scenario: Edit gathering in the header
- **WHEN** an organizer opens a gathering that is neither cancelled nor ended
- **THEN** the link "Edit gathering" is the first control after the main heading outside the heading. Span, location and description follow below the header

### Requirement: Placement of page actions
The page actions SHALL sit at the top right on the line of the main heading, outside the heading. When heading and actions do not fit on one line, the actions SHALL wrap below the heading.

#### Scenario: Create gathering in the header
- **WHEN** an organizer opens the gathering list with a gathering
- **THEN** the link "Create project" is the first control after the main heading outside the heading and the link "Create gathering" follows it. The heading still names the page and the browser tab

#### Scenario: Actions wrap
- **WHEN** the main heading and the page actions do not fit on one line
- **THEN** the page actions wrap below the heading

### Requirement: No page action for a finished gathering
The page of a gathering that is cancelled or has ended SHALL offer no page action.

#### Scenario: No edit for an ended or cancelled gathering
- **WHEN** an organizer opens a gathering that has ended or is cancelled
- **THEN** the page shows no link "Edit gathering"

### Requirement: Save and add another gathering
The form for a new gathering SHALL offer a second button "Save & add another", in German "Speichern & Weiter", after the button "Save". The form that changes a gathering SHALL NOT offer it. In the form for a new gathering "Save" SHALL stay the button that the Enter key triggers and SHALL open the page of the stored gathering, unless that form was opened from the page of a project, as "Page opened after saving from a project" of `projects` says.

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
The form SHALL then show a line, announced to screen readers, that names the title and the span of the stored gathering, or its times as "Times in the notice after a save" says, and links to its page. The line SHALL stay until the next save or refusal replaces it.

#### Scenario: Line names the stored gathering
- **WHEN** an organizer has stored a gathering without times with "Save & add another"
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
The form of the gathering SHALL offer the deadline as an optional number with the unit days or weeks and, next to it, a calendar for the last day to answer. A number in weeks SHALL count 7 days per week. Choosing a day in the calendar SHALL set the number in days. Changing the number or the unit SHALL move the day in the calendar. An empty number SHALL mean no deadline. "Refused last day beside number and unit" names the exceptions.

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

### Requirement: Refused last day beside number and unit
While a native day field holds a refused day as the last day to answer, the empty number SHALL block the save instead of meaning no deadline, and a change of the unit SHALL leave that day.

#### Scenario: Unit changes beside a refused day
- **WHEN** 14 March 2027 is refused as the last day to answer in a native day field and the organizer changes the unit from days to weeks
- **THEN** the field keeps 14 March 2027 and the number stays empty

#### Scenario: Save with an empty number beside a refused day
- **WHEN** 14 March 2027 is refused as the last day to answer in a native day field, the number is empty and the organizer presses "Save"
- **THEN** nothing is sent and the gathering is not saved without a deadline

### Requirement: Selectable days of the deadline calendar
The calendar of the deadline SHALL enable only the days from today by the date of the browser up to the day before the first day. A native day field SHALL carry the same days as its limits, which begin at the stored day when that lies earlier. Both SHALL be disabled without a first day. They SHALL also be disabled when no such day is left, except a native field that still holds a refused day, which then has no limits.

#### Scenario: Enabled days
- **WHEN** an organizer opens the calendar of the deadline
- **THEN** only the days from today by the date of the browser up to the day before the first day are enabled

#### Scenario: No first day
- **WHEN** the form has no first day or the first day is today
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
The response of `GET /api/gatherings` SHALL carry for each gathering in `upcoming` and `past` the gathering and its counts `accepted`, `tentative`, `declined` and `pending`. An invitation without a response SHALL count as pending, as in the totals of the overview. The sum of the four counts SHALL be the number of invitations of the gathering.

#### Scenario: Counts match the overview
- **WHEN** a gathering has 5 accepted, 2 tentative, 2 declined and 5 invitations without a response
- **THEN** its entry in `GET /api/gatherings` carries the counts 5, 2, 2 and 5, the same as the totals of its overview

#### Scenario: No invitations
- **WHEN** a gathering has no invitations
- **THEN** its entry carries four counts of 0

### Requirement: Data of a gathering in the API
A gathering in a list and in the answers of reading, creating and changing a single gathering SHALL carry the data of the gathering and the ids and names of its projects, and neither whether members are invited nor how many.

#### Scenario: Single gathering carries no counts
- **WHEN** an organizer reads a gathering with `GET /api/gatherings/{id}`
- **THEN** the response carries no counts

#### Scenario: Gathering with invited members
- **WHEN** an organizer reads a gathering with three invited members with `GET /api/gatherings/{id}` and in `GET /api/gatherings`
- **THEN** the gathering holds neither `invited` nor `invitationCount` in either response

### Requirement: Places of a gathering
The API SHALL carry the places of a gathering as the list of texts `places` in `Gathering`, `GatheringInput` and `InvitedGathering`, in the order the organizer entered them. Adunata SHALL trim each place and SHALL neither drop nor reorder a place.

#### Scenario: Order kept
- **WHEN** an organizer stores the places " Düsseldorf " and "Köln"
- **THEN** the API returns `places` as `["Düsseldorf", "Köln"]`

### Requirement: Validation of the places
Adunata SHALL accept an empty list. It SHALL refuse a list with the error at the field `places` and the code `required` when a place is empty after trimming, `tooLong` when a place has more than 200 characters after trimming, `comma` when a place holds a comma, `duplicate` when two places are equal without regard to case and `tooMany` when the list holds more than 20 places. The rule on commas SHALL live in the validation of the server, not in the database.

#### Scenario: Empty list
- **WHEN** an organizer stores a gathering with `places` `[]`
- **THEN** Adunata stores it and the API returns `places` as `[]`

#### Scenario: Empty entry
- **WHEN** an organizer stores a gathering with `places` `["Köln", "  "]`
- **THEN** Adunata refuses it with status 422 and the code `required` at the field `places`

#### Scenario: Limits in the OpenAPI document
- **WHEN** someone reads `places` of `GatheringInput` in the OpenAPI document
- **THEN** it names at most 20 entries and no lower limit of entries, and each entry keeps its limits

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
The form of a gathering SHALL show the places in one field labelled "Places (optional)", in German "Orte (freiwillig)", with one entry per place followed by a text input, and the hint "Separate several places with a comma or Enter.", in German "Mehrere Orte trennst du mit Komma oder Enter.", below it. The input SHALL suggest places of other gatherings, as "Suggested titles and places" describes.

#### Scenario: Two places
- **WHEN** an organizer opens the form of a gathering at "Köln" and "Düsseldorf" in German
- **THEN** the field "Places (optional)", in German "Orte (freiwillig)", shows the entries "Köln" and "Düsseldorf" in this order, an empty input and the hint below

### Requirement: Entries of the field of the places
An entry SHALL show the name of the place as a button named "Change <place>", in German "<place> ändern", and a button that removes it named "Remove <place>", in German "<place> entfernen". A long name SHALL wrap inside its entry, and the page SHALL never scroll sideways.

#### Scenario: Long name at 390 px
- **WHEN** a place of 200 characters without spaces is shown at a width of 390 px
- **THEN** the name wraps inside its entry and the page has no horizontal scrollbar

### Requirement: Entering places
A comma or the Enter key SHALL turn the typed text into an entry at the end of the list, except that Enter with a marked suggestion adds that suggestion. Pasted text with commas SHALL give one entry per part, in order, without empty parts. Enter with typed text SHALL NOT save the form.

#### Scenario: Comma ends a place
- **WHEN** an organizer types "Köln,"
- **THEN** the field shows the entry "Köln" and an empty input

#### Scenario: Paste
- **WHEN** an organizer pastes "Köln, Düsseldorf,, Halle (Saale), köln"
- **THEN** the field shows the entries "Köln", "Düsseldorf" and "Halle (Saale)" in this order and no message

### Requirement: Typed place when the input is left or the form is saved
Leaving the input of the field of the places SHALL turn the typed text into an entry, after the pointer is released when a pointer caused it. Saving with either button SHALL first turn the typed text into an entry. The window losing the focus SHALL NOT turn it into an entry.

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
The field of the places SHALL show a refusal of the server as the other fields of the form do, with an edge in the error colour and the message below. A refused save with an error at `places` SHALL move the focus to the input of the places. An empty field SHALL be no error. The code `required`, which the server gives for an empty entry, SHALL read "Fill in this field.", in German "Fülle dieses Feld aus."

#### Scenario: Save without a place
- **WHEN** an organizer saves a gathering with an empty field of the places
- **THEN** the form sends `places` as `[]`, Adunata stores the gathering and the field shows no error

#### Scenario: Refusal of the server
- **WHEN** the server refuses a save with the code `duplicate` at `places`
- **THEN** the field shows "Each place may appear only once.", in German "Jeder Ort darf nur einmal vorkommen.", with the error edge and the focus is on the input of the places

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
Pages and mails SHALL give the same text for the same list of at least one place and the same language, and the same text for marked places. This covers the gathering list, the overview of a gathering, the response page, the place line of the mails and the cancellation sentence of an English mail. Without a place, "Place that follows", "Cancellation mail without a place", "Marks in the cancellation mail" and "Rows of the gathering list", and "Head of the overview" of `responses` apply.

#### Scenario: Response page
- **WHEN** a member whose language is German opens the personal link of a gathering at "Köln" and "Düsseldorf" in March 2027
- **THEN** the italic line reads "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027"

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Köln" and "Düsseldorf" from 12 to 14 March 2027 and a member's language is English
- **THEN** both parts read "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do."
- **AND** a member whose language is German gets the place line "Köln and Düsseldorf, March 2027", in German "Köln und Düsseldorf, März 2027", and the sentence "Probenwochenende in Köln and Düsseldorf, March 12–14, 2027, does not take place. There is nothing more for you to do." without the places, in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

### Requirement: Escaped places in mails
Text of a place SHALL stay escaped in the HTML of mails.

#### Scenario: Place with markup
- **WHEN** a gathering at "<b>Köln</b>" is cancelled and Adunata mails its members
- **THEN** the HTML part shows the text "<b>Köln</b>" as it was typed and no bold text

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
The deadline of the form SHALL carry the legend "Deadline for responses (optional)", in German "Frist für Antworten (freiwillig)" and the question "How long before the first day does the deadline end?", in German "Wie lange vor dem ersten Tag endet die Frist?". It SHALL carry no hint.

#### Scenario: Description of the number
- **WHEN** an organizer opens the form for a new gathering
- **THEN** the number of the deadline is described by "How long before the first day does the deadline end?" alone and no text stands below the fields of the deadline

#### Scenario: Narrow screen
- **WHEN** the form is 390 px wide with the text enlarged to 200 %
- **THEN** the fields of the deadline wrap and the page does not scroll sideways

### Requirement: Sentence about late declines in the form
While the form has a first day and a deadline of more than 1 day, it SHALL show the sentence "After this deadline, members can only decline.", in German "Nach dieser Frist können Mitglieder nur noch absagen." With a deadline of 1 day it SHALL show no sentence, because the gathering begins right after the last day to answer and then takes no decline. No sentence of the form SHALL name the last day to answer, because the calendar beside the number shows it.

#### Scenario: Sentence from the form
- **WHEN** an organizer enters 14 March 2027 as first day and 7 days as deadline
- **THEN** the form says "After this deadline, members can only decline.", in German "Nach dieser Frist können Mitglieder nur noch absagen.", no sentence names 7 March 2027, and the calendar shows 7 March 2027

#### Scenario: Deadline of 1 day
- **WHEN** an organizer enters 14 March 2027 as first day and 1 day as deadline
- **THEN** the form shows no sentence below the deadline and the calendar shows 13 March 2027

#### Scenario: No number
- **WHEN** the number of the deadline is empty
- **THEN** the form shows no sentence below the deadline

### Requirement: Alert after deleting a project
After a project was deleted, the gathering list SHALL show a success alert below its head that names the project, such as "Weihnachtsoratorium was deleted.", in German "Weihnachtsoratorium ist gelöscht.", and SHALL move the focus to it. Opening the gathering list any other way SHALL show no such alert.

#### Scenario: After a deletion
- **WHEN** the deletion of the project Weihnachtsoratorium has ended
- **THEN** the gathering list shows "Weihnachtsoratorium was deleted." with the focus on it

#### Scenario: Open from the header
- **WHEN** an organizer opens the gathering list through the entry "Gatherings"
- **THEN** the page shows no alert about a deleted project

#### Scenario: Back to the list after a deletion
- **WHEN** the gathering list shows "Weihnachtsoratorium was deleted.", the organizer opens a gathering and goes back with the Back button of the browser
- **THEN** the gathering list shows no alert about a deleted project

### Requirement: Joining and leaving projects
Only a gathering that is neither cancelled nor ended SHALL join a project. Adunata SHALL refuse every other join: a cancelled gathering with the code `cancelled` at the field `projectIds`, and an ended gathering as every change of it with the code `ended`. A gathering at which no member stands that joins a project SHALL draw its members from the line-up of the project, as "Gathering draws from the line-up" of `projects` describes. Joining or leaving a project SHALL send no mail.

#### Scenario: Join without invitations
- **WHEN** an organizer ticks the project Weihnachtsoratorium for a gathering without invited members and saves, and no mail of a project named the gathering to a member of its line-up
- **THEN** the gathering lies in Weihnachtsoratorium and every active member of its line-up stands at it, not notified yet

#### Scenario: Join of a cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds`

#### Scenario: Join of a cancelled gathering with invitations
- **WHEN** a request saves a cancelled gathering with invited members with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `cancelled` at `projectIds` and changes no invitation

#### Scenario: Join of an ended gathering
- **WHEN** an organizer saves an ended gathering with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended`

#### Scenario: Join of an ended gathering with invitations
- **WHEN** a request saves an ended gathering with invited members with a project it does not lie in yet
- **THEN** Adunata refuses the change with the code `ended` and changes no invitation

### Requirement: Join of a gathering with invited members
A gathering at which members stand SHALL join a project only as "Joining a gathering with invited members" of `projects` describes, and Adunata SHALL refuse such a join with the code `changed` at `projectIds` while the save does not confirm the outcome of the join as it stands at the save, as "Confirming the join" of `projects` describes.

#### Scenario: Join with invitations without confirmation
- **WHEN** a request saves a gathering with an invited member and a project it does not lie in yet and confirms no outcome
- **THEN** Adunata answers with status 422 and the code `changed` at `projectIds` and keeps the gathering, its invitations and the line-up as they were

### Requirement: Leaving a project
A gathering SHALL leave a project at any time its form is open, and everyone invited to it SHALL stay invited.

#### Scenario: Leave with invitations
- **WHEN** an organizer removes the tick of a project from a gathering with invited members and saves
- **THEN** the gathering lies no longer in the project, every invitation stays and the outbox of mails holds no new mail

### Requirement: Invitation of a gathering in a project
A gathering in a project SHALL receive no invitation through the action to invite.

#### Scenario: No invitation by the action to invite
- **WHEN** an organizer uses the action to invite for a gathering that lies in a project
- **THEN** the gathering receives no invitation

### Requirement: Refusal of a deleted project
A project that no longer exists SHALL be refused with the code `deleted` at the field `projectIds` and its id as `conflict`.

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer saves a gathering with a ticked project that was deleted meanwhile
- **THEN** Adunata refuses it with the code `deleted` at `projectIds` with the id of that project as `conflict` and stores nothing

### Requirement: Field of the projects
The form of a gathering SHALL show the field "Projects", in German "Projekte", as its first `fieldset` before "Title", as a list of checkboxes with a `legend` and without a hint. It SHALL list the current projects in the order of current projects and a past project only when the gathering already lies in it or the form was opened from the page of that project.

#### Scenario: One project
- **WHEN** the instance has one current project
- **THEN** the field "Projects" lists it unticked before "Title"

#### Scenario: Past project
- **WHEN** a gathering lies in a past project
- **THEN** its form lists that project ticked, and the form of another gathering does not list it

### Requirement: Open and folded projects in the field
The first four projects and every ticked project SHALL stand open. The others SHALL stand behind the trigger "More projects (8)", in German "Weitere Projekte (8)", with `aria-expanded`. Without any project in the instance the field SHALL be left out.

#### Scenario: No project
- **WHEN** an organizer opens the form of a new gathering in an instance without projects
- **THEN** the form starts with "Title" and shows no field "Projects"

#### Scenario: Five projects
- **WHEN** the instance has five current projects
- **THEN** the field shows four checkboxes and the trigger "More projects (1)"

#### Scenario: Twelve projects
- **WHEN** the instance has twelve current projects and the form is shown at 390 px
- **THEN** the field shows four checkboxes and "More projects (8)" and "Title" starts within the first 560 px of the page

#### Scenario: Ticked project behind the trigger
- **WHEN** a gathering lies in the sixth of six current projects
- **THEN** its form shows that project ticked among the open ones and "More projects (1)"

### Requirement: Ticks of a new gathering
A new gathering SHALL start without a tick, and from the page of a project with that project ticked. "Save & add another" SHALL keep the ticks.

#### Scenario: New gathering from a past project
- **WHEN** an organizer chooses "Create gathering" on the page of a past project
- **THEN** the field lists that project ticked

#### Scenario: Save and add another keeps the ticks
- **WHEN** an organizer ticks Weihnachtsoratorium and chooses "Save & add another"
- **THEN** the form stays open with Weihnachtsoratorium still ticked

### Requirement: Destination of Save in the form of a gathering
"Save" in the form of a new gathering SHALL open the page of the project when the form was opened from there and the stored gathering lies in that project, as "Page opened after saving from a project" of `projects` describes, otherwise the page of the gathering. When the server refuses the project the form of a new gathering was opened from as deleted, "Save" SHALL open the page of the gathering.

#### Scenario: Deleted project of origin
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the server answers on "Save" that Sommer no longer exists and the organizer saves again
- **THEN** Adunata opens the page of the new gathering

#### Scenario: Save from the page of a project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Sommer and saves
- **THEN** Adunata opens the page of the project Sommer

#### Scenario: Save without a project of origin
- **WHEN** an organizer saves the form of a new gathering that was not opened from the page of a project, or a form that changes a gathering and was opened from its page or through its address
- **THEN** Adunata opens the page of the gathering

### Requirement: Field for a gathering with invited members
The form of a gathering with an invited member SHALL list the projects as the form of a gathering without invited members does, and SHALL show no sentence about invited members.

#### Scenario: Gathering with invited members
- **WHEN** an organizer opens the form of a gathering with invited members that lies in the project Weihnachtsoratorium while the instance has the current projects Weihnachtsoratorium, Passion and Sommer
- **THEN** the field lists Weihnachtsoratorium ticked and Passion and Sommer unticked, and the form does not contain "Only a gathering without invited members can join a project."

#### Scenario: Tick a project for a gathering with invited members
- **WHEN** an organizer ticks Passion in the form of a gathering with 27 invited members
- **THEN** the field shows no preview below its check boxes

### Requirement: Save step for a join with invited members
When a tick joins a project for a gathering with an invited member, "Save" SHALL open the step "Check the change" that "Step "Check the change"" of `projects` describes instead of saving. When the server refuses a save of the form with `changed`, because members were invited after the form opened, the form SHALL open that step with the outcome as it stands now and the text of a refusal with `changed` that "Refused save from the step" of `projects` gives.

#### Scenario: Save opens the step
- **WHEN** an organizer ticks Passion in the form of a gathering with 27 invited members and chooses "Save"
- **THEN** the step "Check the change" opens and the gathering does not lie in Passion yet

#### Scenario: Invited meanwhile
- **WHEN** an organizer opens the form of the gathering "Konzert" without invited members, another organizer invites 3 members to it, and the first organizer ticks Passion and chooses "Save"
- **THEN** the step "Check the change" opens with the outcome for the 3 invited members, its region with `role="alert"` shows "Something changed at Konzert in the meantime. Check the change again." and "Konzert" does not lie in Passion yet

### Requirement: Field of a cancelled gathering
The form of a cancelled gathering SHALL list only the projects it lies in, ticked. When the server refuses a join with `cancelled`, the field SHALL show "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", in German "Dieses Treffen wurde inzwischen abgesagt. Ein abgesagtes Treffen kommt in kein Projekt.", and SHALL remove the new ticks.

#### Scenario: Cancelled gathering
- **WHEN** an organizer opens the form of a cancelled gathering that lies in the project Weihnachtsoratorium
- **THEN** the field lists only Weihnachtsoratorium, ticked

#### Scenario: Cancelled meanwhile
- **WHEN** an organizer ticks a project and saves a gathering that another organizer cancelled meanwhile
- **THEN** the field shows "This gathering was cancelled in the meantime. A cancelled gathering cannot join a project.", the new tick is removed and the focus moves to the text

### Requirement: Deleted project in the field
When the server refuses a deleted project, the field SHALL show "The project Passion no longer exists. Its tick is removed. Save again.", in German "Das Projekt Passion gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", and SHALL remove its tick.

#### Scenario: Deleted project
- **WHEN** an organizer saves with the project Passion ticked and the server answers that Passion no longer exists
- **THEN** the field shows "The project Passion no longer exists. Its tick is removed. Save again." with the focus and Passion is no longer ticked

### Requirement: Focus after a refusal in the field
After each refusal the focus SHALL move to the text and every other value SHALL stay.

#### Scenario: Focus after a refusal
- **WHEN** the server refuses a save of the form with the project Passion ticked because Passion no longer exists and the other fields hold values
- **THEN** the focus moves to the text of the field and every other value stays

### Requirement: Preview below the field of projects
Below the field SHALL stand the preview that "Preview of joining below the field "Projects"" and "Preview of leaving below the field "Projects"" of `projects` describe.

#### Scenario: Preview below the field
- **WHEN** an organizer removes the tick of Weihnachtsoratorium in the form of a gathering with 25 invitations
- **THEN** the field shows the preview "All 25 stay at this gathering." below its check boxes

### Requirement: Choice of the order of the gathering list
As soon as one project exists, the gathering list SHALL show the choice "Order", in German "Ordnen", below the head of the page and below the notice after a deletion, with "By project", in German "Nach Projekt", and "By date", in German "Nach Datum". The choice SHALL be a radio group of chips like the choice "Show" on the list of members. "By project" SHALL be the default. The device SHALL remember the chosen order and SHALL open the list in it.

#### Scenario: Default order
- **WHEN** an organizer opens the gathering list with a current and a past project on a device that remembers no order
- **THEN** the choice "Order" shows "By project" chosen and the page shows the sections "Current projects", "Without project" and "Past projects"

#### Scenario: Remembered order
- **WHEN** an organizer chooses "By date" while a current project and a past gathering exist and reloads the page
- **THEN** the choice shows "By date" chosen and the page shows "Current projects", "Upcoming" and "Past"

#### Scenario: Back through the header
- **WHEN** an organizer chose "By date", opens the page of a project and chooses the entry "Gatherings" of the header
- **THEN** the gathering list opens by date

#### Scenario: Arrow keys
- **WHEN** the focus is on the chosen chip "By project" and the organizer presses the right arrow key
- **THEN** "By date" is chosen and has the focus, the page shows the list by date and Tab moves the focus past the choice to the next control after it

#### Scenario: Focus stays on the choice
- **WHEN** an organizer chooses "By project" with the pointer while the list stands by date
- **THEN** the focus stays on "By project"

#### Scenario: Notice above the choice
- **WHEN** a project was deleted and the gathering list opens with "Weihnachtsoratorium was deleted." while another project exists
- **THEN** the notice stands above the choice "Order" in either order

#### Scenario: Storage of the device fails
- **WHEN** the storage of the device throws on every read and every write and the organizer opens the gathering list with a project
- **THEN** the list stands by project with only the latest year of each section open, and choosing "By date" still shows the list by date

### Requirement: Order of the gathering list across tabs and without storage
When an organizer chooses an order in one tab and the browser stores it, the gathering list in every other open tab of the same browser SHALL change to that order without a reload. When the browser refuses to store the chosen order, Adunata SHALL keep it until the page reloads or another tab stores an order, also while the organizer visits other pages.

#### Scenario: Order chosen in another tab
- **WHEN** the gathering list is open by project in two tabs and an organizer chooses "By date" in one of them
- **THEN** the other tab shows "By date" chosen and the list by date

#### Scenario: Refused order lasts across pages
- **WHEN** the browser refuses to store the order and an organizer chooses "By date", opens the page of a project and returns to the gathering list
- **THEN** the gathering list opens by date

### Requirement: Current projects in the gathering list
By project, the section "Current projects", in German "Aktuelle Projekte", SHALL show one group per current project in the order of current projects. A group SHALL show all gatherings of its project by first day, past, cancelled and upcoming together, as rows of the gathering list. A gathering in several projects SHALL stand in the group of each. Without a current project the section SHALL read "No current projects.", in German "Keine aktuellen Projekte."

#### Scenario: Project without a gathering
- **WHEN** an organizer opens the gathering list by project with one project without a gathering and with gatherings without a project
- **THEN** "Current projects" shows the group of the project with its name as a link to its page and "No gatherings yet", in German "Noch keine Treffen", and no row, every gathering stands under "Without project" and the page shows no section "Past projects"

#### Scenario: Order of current groups
- **WHEN** project A was created before project B and both have no gathering, project C has its next gathering in two weeks, project D in one week and project E has only a cancelled gathering ahead
- **THEN** "Current projects" shows the groups B, A, D, C and E in this order

#### Scenario: Gatherings of a group
- **WHEN** a current project has a gathering that ended last week, a cancelled gathering next week and a gathering in a month
- **THEN** its group shows the three rows by first day, the ended one first

#### Scenario: Gathering in two projects
- **WHEN** a gathering lies in the current projects Weihnachtsoratorium and Passion
- **THEN** its row stands in both groups

#### Scenario: Gathering in a current and a past project
- **WHEN** a gathering lies in a current project and in a past project
- **THEN** its row stands in the group of the current project and in the group of the past project

#### Scenario: Eight current projects
- **WHEN** an organizer opens the gathering list by project with eight current projects of three or four gatherings each
- **THEN** "Current projects" shows eight groups in the order of current projects, each with all its rows

#### Scenario: No current project
- **WHEN** every project is past
- **THEN** "Current projects" reads "No current projects.", in German "Keine aktuellen Projekte."

#### Scenario: Saved project in the list
- **WHEN** an organizer opens the gathering list, then saves the new project "Weihnachtsoratorium" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** "Current projects" shows the group of Weihnachtsoratorium without reloading the page

#### Scenario: Renamed project in the list
- **WHEN** an organizer opens the gathering list, then renames the project Weihnachtsoratorium to "Weihnachtsoratorium 2027" and goes back to the gathering list through the entry "Gatherings" of the header
- **THEN** the head of its group reads "Weihnachtsoratorium 2027" without reloading the page

### Requirement: Head of the group of a project
The head of a group SHALL be a heading that holds the name of the project as its only link, to the page of the project, in the serif at the weight 650 and 16 px. Next to the name SHALL stand, muted, the span of the project as the page of a project writes it, or "No gatherings yet", in German "Noch keine Treffen". The head SHALL be an `h3` under "Current projects" and an `h4` under "Past projects".

#### Scenario: Span next to the name
- **WHEN** a current project has gatherings from 4 to 20 December 2026
- **THEN** the head of its group is an `h3` with the name as a link to `/projects/<id>` and "Fri, December 4 – Sun, December 20, 2026" muted next to it

#### Scenario: Long name
- **WHEN** a project has a name of 100 characters without spaces
- **THEN** the head of its group shows the whole name over several lines and never cuts it

### Requirement: Gatherings without a project in the gathering list
By project, the section "Without project", in German "Ohne Projekt", SHALL show the upcoming gatherings without a project by first day. Without upcoming ones the section SHALL read "No upcoming gatherings.", in German "Keine kommenden Treffen.", above "Past" where that stands.

#### Scenario: Upcoming and past without a project
- **WHEN** gatherings without a project lie in the next month and in 2025
- **THEN** "Without project" shows the upcoming rows, then "Past" with the year 2025 as a button inside an `h4`

#### Scenario: Every gathering in a project
- **WHEN** every gathering lies in a project
- **THEN** "Without project" reads "No upcoming gatherings." and shows no heading "Past"

### Requirement: Past gatherings without a project in the gathering list
Below the upcoming gatherings of the section "Without project" an `h3` "Past", in German "Vergangene", SHALL show the past gatherings without a project in collapsible years like the list by date, each year button inside an `h4`. Without past gatherings without a project the `h3` "Past" SHALL be left out.

#### Scenario: Only past gatherings without a project
- **WHEN** every gathering without a project has ended
- **THEN** "Without project" reads "No upcoming gatherings." and shows "Past" with its years below

#### Scenario: No past gathering without a project
- **WHEN** no past gathering lies outside a project
- **THEN** "Without project" shows no heading "Past"

### Requirement: Past projects in the gathering list
By project, the section "Past projects", in German "Vergangene Projekte", SHALL show the past projects in collapsible years by the year of their last day, latest year first. The button of a year SHALL sit inside an `h3`, carry `aria-expanded` and name the year and the number, as "2 projects", in German "2 Projekte", or "1 project", in German "1 Projekt". Inside a year each project SHALL stand as a group with the latest last day first. Without a past project the section SHALL be left out.

#### Scenario: Past project over New Year
- **WHEN** a past project spans from 30 December 2025 to 2 January 2026 and a past gathering without a project runs on the same days
- **THEN** "Past projects" lists the project in the year 2026, while "Without project" lists the gathering in the year 2025

#### Scenario: Head of a past project
- **WHEN** an organizer opens a year of "Past projects"
- **THEN** each project in it has an `h4` with its name as a link to its page and no button

#### Scenario: Many past projects
- **WHEN** 22 past projects end in the eight years from 2019 to 2026 and gatherings without a project lie in the same years, on a device that remembers no year
- **THEN** "Past projects" shows eight years from 2026 to 2019 and only 2026 is open

#### Scenario: Number of projects
- **WHEN** one year of "Past projects" holds one project and another year holds two
- **THEN** the buttons read "1 project" and "2 projects", in German "1 Projekt" and "2 Projekte"

### Requirement: Open years remembered per section
The device SHALL remember the open years of "Without project" and of "Past projects" under keys of their own, apart from each other and apart from the years of the list by date. In each section a year without a remembered choice SHALL start open only if it is the latest year of that section.

#### Scenario: Open years kept apart
- **WHEN** an organizer closes 2025 under "Past projects", reloads the page and then chooses "By date"
- **THEN** 2025 stays closed under "Past projects", while 2025 under "Without project" and under the list by date keep their own state

### Requirement: Projects in the gathering list API
`GET /api/gatherings` SHALL return every project with its span, its number of gatherings and whether it is past, in the order of the projects that `GET /api/projects` uses, next to the upcoming and the past gatherings. Each gathering SHALL name the ids of its projects. Projects and gatherings SHALL come from one snapshot of the database. Only an organizer with a session SHALL read the list.

#### Scenario: Project without a gathering in the list
- **WHEN** an organizer reads `GET /api/gatherings` while a project without a gathering and a project with a gathering exist
- **THEN** the response lists both projects in the order of `GET /api/projects`, and the gathering names the id of its project

#### Scenario: No organizer session
- **WHEN** `GET /api/gatherings` comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Narrow gathering list by project
By project, the gathering list SHALL scroll only vertically at 320 px and at 390 px with text at 200 %. In a narrow container the span in the head of a group SHALL break below the name.

#### Scenario: Long name at 390 px
- **WHEN** the gathering list by project shows a project with a name of 100 characters at 390 px with text at 200 %
- **THEN** the whole name is visible, the span stands below it and the page has no horizontal scrollbar

### Requirement: Delete gatherings
An organizer SHALL be able to delete every gathering, whether it is open, cancelled or has ended, through `DELETE /api/gatherings/{id}`. Adunata SHALL then delete the gathering together with its invitations, their responses, its place in projects, the stored declines of asked members, the records of project mails and old links that name it. Nothing SHALL restore it. The projects of the gathering SHALL stay.

#### Scenario: Delete an open gathering
- **WHEN** an organizer sends `DELETE /api/gatherings/{id}` for an open gathering with invitations, responses and a project
- **THEN** the answer has status 204, `GET /api/gatherings/{id}` answers 404, no row of `invitations`, `responses`, `gathering_projects`, `asked_declines`, `project_mail_gatherings` or `project_link_old_links` names the gathering or its invitations, and the project still exists

#### Scenario: Delete a cancelled or ended gathering
- **WHEN** an organizer deletes a gathering that is cancelled and then one whose last day lies in the past
- **THEN** both answers have status 204 and both gatherings are gone

#### Scenario: Without a session
- **WHEN** a request without an organizer session sends `DELETE /api/gatherings/{id}`
- **THEN** the answer has status 401 and the gathering stays

#### Scenario: Unknown gathering
- **WHEN** an organizer sends `DELETE /api/gatherings/{id}` for an id no gathering has
- **THEN** the answer has status 404 and the outbox holds no new mail

#### Scenario: Personal link of a deleted gathering
- **WHEN** a member opens the personal link of an invitation to a deleted gathering
- **THEN** Adunata shows the page of an invalid link

### Requirement: Outbox after deleting a gathering
When an organizer deletes a gathering, Adunata SHALL delete every mail about its invitations in the outbox except a cancellation mail that still waits, which SHALL stay and go out. This SHALL also hold for a cancellation that an organizer resent.

#### Scenario: Waiting mail of the invitations goes
- **WHEN** an invitation mail or a reminder of the gathering still waits in the outbox and an organizer deletes the gathering, whether it is open or was cancelled after the mail was queued
- **THEN** that mail is no longer in the outbox

#### Scenario: Waiting cancellation mail of a cancelled gathering stays
- **WHEN** an organizer cancels a gathering, deletes it before the cancellation mail is sent, and the cancellation mail to a notified member and the one to an asked member still wait
- **THEN** both cancellation mails stay in the outbox without a reference, the delivery sends both, and the deletion queues no other mail

#### Scenario: Waiting resent cancellation stays
- **WHEN** the cancellation mail to a notified member failed for good, an organizer resends it and deletes the cancelled gathering while the resent mail still waits
- **THEN** the resent mail stays in the outbox without a reference, the delivery sends it, the failed mail is gone and the deletion queues no other mail

#### Scenario: Resend requested while the cancellation runs
- **WHEN** an organizer requests the resend before a cancellation of the gathering ends, Adunata accepts it after the cancellation and an organizer deletes the gathering while the resent mail still waits
- **THEN** the resent mail stays in the outbox without a reference and the delivery sends it

### Requirement: Mail on deleting an open gathering
Deleting a gathering that is neither cancelled nor ended SHALL queue the cancellation mail for every member a cancellation of the gathering would reach, with the texts and the calendar file a cancellation of the gathering would send. The calendar file SHALL carry `STATUS:CANCELLED` and a `SEQUENCE` one higher than before. The mail SHALL belong to the member and to no invitation, so it stays in the outbox after the gathering is gone and is delivered.

#### Scenario: Notified members get the cancellation mail
- **WHEN** an organizer deletes an open, never changed gathering "Probenwochenende" with two notified invitations, one invitation not notified yet and one member taken out, and no mail of a project named it
- **THEN** the outbox holds exactly two new mails, one for each notified member, each belonging to its member and without a reference, with the subject "Cancelled: Probenwochenende, <span>", in German "Abgesagt: Probenwochenende, <span>", the content of a cancellation mail and a calendar file with the `UID` of the gathering, `STATUS:CANCELLED` and `SEQUENCE:1`

#### Scenario: Asked members get the cancellation mail
- **WHEN** an organizer deletes an open gathering with one notified invitation of Mia, where mails of two projects named the gathering to the asked member Clara and a mail of a project named it to Mia too
- **THEN** the outbox holds exactly two new mails, one for Mia and one for Clara, each without a reference and with a calendar file with `STATUS:CANCELLED`

#### Scenario: Mail survives the deletion and is sent
- **WHEN** the deletion of an open gathering has queued a cancellation mail and the delivery runs afterwards
- **THEN** the mail is delivered to the member

#### Scenario: No mail for a cancelled gathering
- **WHEN** an organizer deletes a gathering that is cancelled
- **THEN** the outbox holds no new mail

#### Scenario: No mail for an ended gathering
- **WHEN** an organizer deletes a gathering whose last day lies in the past and that has notified invitations
- **THEN** the outbox holds no new mail

#### Scenario: No mail through a line-up alone
- **WHEN** an organizer deletes an open gathering of a project where a member of the line-up has an invitation that is not notified and to whom no mail of a project named the gathering
- **THEN** that member gets no mail

### Requirement: Deletion waits for the lock of the gathering
The deletion SHALL lock the gathering before it deletes anything. It SHALL decide what it deletes and whom it mails from what it reads under that lock. It SHALL queue its mails and delete in one transaction, so it cannot interleave with a cancellation, an invitation, a change or a save of a line-up. A writer that waited for the lock of a gathering deleted meanwhile SHALL answer as for an unknown gathering.

#### Scenario: Deletion waits for a writer
- **WHEN** a transaction holds the lock of a gathering and an organizer deletes the gathering
- **THEN** the deletion answers only after that transaction ends

#### Scenario: Change after a deletion
- **WHEN** a change of a gathering waits for the lock that a deletion of the same gathering holds
- **THEN** the change answers 404 once the deletion commits

### Requirement: Sentence of consequence of a deletion
Once the responses have loaded, the section SHALL show the consequence of the deletion above the button. When the deletion sends mails, it SHALL name their number and say that all responses are lost. When it sends no mail and a response exists, it SHALL only say that all responses are lost. When it sends no mail and no response exists, there SHALL be no such sentence. The number SHALL be the field `cancellationMails` of `GET /api/gatherings/{id}/overview`.

#### Scenario: Open gathering with mails
- **WHEN** an organizer opens an open gathering with 12 notified invitations
- **THEN** the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Open gathering with one mail
- **WHEN** an organizer opens an open gathering with one notified invitation
- **THEN** the section reads "One member gets the cancellation mail. All responses are lost.", in German "Ein Mitglied bekommt die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Cancelled gathering with responses
- **WHEN** an organizer opens a cancelled or ended gathering where a member accepted, declined or answered maybe
- **THEN** the section reads "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Nothing follows
- **WHEN** an organizer opens a gathering whose overview carries `cancellationMails` 0 and that has no response
- **THEN** the section shows no sentence between heading and button

### Requirement: Count of cancellation mails
The field `cancellationMails` of `GET /api/gatherings/{id}/overview` SHALL count the members who get the cancellation mail on a deletion, asked members included. That field SHALL be 0 for a gathering that is cancelled or ended.

#### Scenario: Asked members in the count
- **WHEN** an organizer opens an open gathering with 10 notified invitations, where mails of projects named the gathering to two asked members without an invitation there and to one of the 10 notified members
- **THEN** `GET /api/gatherings/{id}/overview` answers with `cancellationMails` 12 and the section reads "12 members get the cancellation mail. All responses are lost.", in German "12 Mitglieder bekommen die Mail zur Absage. Alle Rückmeldungen gehen verloren."

#### Scenario: Count of a cancelled or ended gathering
- **WHEN** an organizer requests the overview of a cancelled gathering and of an ended one, each with notified invitations and members a mail of a project named it to
- **THEN** both answers carry `cancellationMails` 0

### Requirement: Alert after deleting a gathering
After a gathering was deleted, the gathering list SHALL show the success alert below its head that names the title, such as "Probenwochenende was deleted.", in German "Probenwochenende ist gelöscht.", and SHALL move the focus to it. The title SHALL travel in the state of the navigation, never in the address of the page. Opening the gathering list any other way SHALL show no such alert.

#### Scenario: After a deletion
- **WHEN** the deletion of the gathering Probenwochenende has ended
- **THEN** the gathering list at `/gatherings` shows "Probenwochenende was deleted." with the focus on it and does not list Probenwochenende

#### Scenario: Opened from a project
- **WHEN** an organizer opened the gathering from the page of a project and deletes it
- **THEN** the gathering list opens with the alert, not the page of the project

### Requirement: Back after deleting a gathering
After the deletion of a gathering the gathering list SHALL take the place of the overview in the history of the browser, so "Back" leads to the page before the overview and never requests the deleted gathering.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering Probenwochenende from the page of a project, deletes it, and goes back in the browser from the gathering list that opens
- **THEN** the page of the project opens, no request `GET /api/gatherings/{id}` for the deleted gathering goes out after the deletion and no error page appears

### Requirement: Long title in the texts of deleting a gathering
The question before the deletion of a gathering SHALL wrap a title without spaces inside the dialog.

#### Scenario: Title of 100 characters
- **WHEN** an organizer presses "Delete gathering" on the overview of a gathering whose title has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title of the question shows the whole title and neither the page nor the dialog scrolls horizontally

### Requirement: Focus after a failed save of a gathering
After a save of the form of a gathering that fails and shows its text in the alert region below the buttons, the focus SHALL lie on the pressed button, "Save" or "Save & add another", once it is enabled again. The focus SHALL never lie on the body of the page. A refusal with 422 SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Failed save and add another
- **WHEN** an organizer enters the title "Probe" in the form of a new gathering, presses "Save & add another" and the server answers `POST /api/gatherings` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save & add another" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new gathering with 422 for the field "Title"
- **THEN** the field "Title" has the focus

### Requirement: Alert region cleared by each press
Each press of "Save" or "Save & add another" SHALL empty the alert region below the buttons when it starts. A refusal that repeats the text of the one before SHALL then show as a new alert, so a screen reader announces it again.

#### Scenario: Same failure twice
- **WHEN** an organizer presses "Save" in the form of a new gathering, the server answers with status 500, the organizer presses "Save" again and the server answers with status 500 again
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." after each press, and the alert after the second press is a new element that replaced the first

### Requirement: Control characters in the title and the places
Adunata SHALL refuse a gathering whose title or one of whose places, after trimming, holds a control character, a character of the Unicode category Cc. It SHALL answer with status 422 and the code `invalid` at the field `title` or `places` and store nothing. At the title `required` and `tooLong` SHALL come first. At the places `required`, `tooMany` and `tooLong` SHALL come first, and `invalid` SHALL come before `comma` and `duplicate`.

#### Scenario: NUL in the title
- **WHEN** an organizer creates a gathering with the title "Probe" followed by U+0000 and "wochenende"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `title` and stores no gathering

#### Scenario: Line break inside the title
- **WHEN** an organizer changes the title of a gathering to "Probe" followed by a line feed and "Konzert"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `title` and keeps the old title

#### Scenario: Control character in a place
- **WHEN** an organizer stores the places "Köln" and "Düssel" followed by U+007F and "dorf"
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `places` and stores nothing

#### Scenario: Line break at the end of a place is trimmed
- **WHEN** an organizer stores the place "Köln" followed by a line feed
- **THEN** Adunata stores the place "Köln"

#### Scenario: Message at the field of the places
- **WHEN** the server refuses the places with the code `invalid`
- **THEN** the field of the places shows "This value is not valid.", in German "Dieser Wert ist ungültig.", with the error edge

### Requirement: Control characters in the description of a gathering
Adunata SHALL refuse a gathering whose description, after trimming, holds a control character other than line feed U+000A, carriage return U+000D and tab U+0009. It SHALL answer with status 422 and the code `invalid` at the field `description` and store nothing. The code `tooLong` SHALL take precedence. Stored descriptions SHALL stay as they are.

#### Scenario: Line breaks and tabs are kept
- **WHEN** an organizer saves a gathering whose description is "Ablauf:" followed by a carriage return, a line feed, a tab and "Einsingen"
- **THEN** Adunata stores the description with the carriage return, the line feed and the tab

#### Scenario: NUL in the description
- **WHEN** an organizer saves a gathering whose description holds U+0000 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`

#### Scenario: Escape character in the description
- **WHEN** an organizer saves a gathering whose description holds U+001B between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `description`

### Requirement: Counts of one gathering in the API
`GET /api/gatherings/{id}/counts` SHALL return the counts `accepted`, `tentative`, `declined`, `pending` and `notified` of that gathering, with the same values as its entry in `GET /api/gatherings`. Only an organizer with a session SHALL read them. An unknown gathering SHALL answer with status 404.

#### Scenario: Counts of a gathering with invitations
- **WHEN** an organizer reads the counts of a gathering with 5 accepted, 2 tentative, 2 declined and 5 invitations without a response, of which 9 are notified
- **THEN** the response carries the counts 5, 2, 2 and 5 and `notified` 9, the same as the entry of the gathering in `GET /api/gatherings`

#### Scenario: Gathering without invitations
- **WHEN** an organizer reads the counts of a gathering that has no invitation
- **THEN** every count is 0

#### Scenario: Member taken out
- **WHEN** an organizer reads the counts of a gathering where one of three invited members is taken out
- **THEN** the four counts of answers sum to 2

#### Scenario: Unknown gathering
- **WHEN** an organizer reads the counts of a gathering that does not exist
- **THEN** Adunata answers with status 404

#### Scenario: No organizer session
- **WHEN** the request comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Form of a gathering reads the counts
The form of a stored gathering SHALL take whether members are invited and how many from the counts of that gathering. Save SHALL use the counts that the form holds and SHALL not wait for a reload of them.

#### Scenario: Join of a gathering with invited members
- **WHEN** an organizer ticks a project in the form of a gathering whose counts sum to 3 and presses Save
- **THEN** the step "Check the change" opens, as it does for a gathering with invited members

#### Scenario: Gathering without invitations
- **WHEN** an organizer ticks a project in the form of a gathering whose counts are all 0 and presses Save
- **THEN** the gathering is saved without the step

### Requirement: Counts of a gathering fail to load
When the counts of a stored gathering fail to load again while its form is open, the form SHALL keep the counts it has and show the warning about the last state of `user-interface`, and Save SHALL work. When the reload answers with status 404, the form SHALL show "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", as "Form whose record no longer exists" of `user-interface` describes.

#### Scenario: Counts fail to load
- **WHEN** the counts of the gathering fail to load again while the form is open and the organizer presses Save
- **THEN** the warning stands above the page, and the form saves the gathering

#### Scenario: Counts of a deleted gathering
- **WHEN** another organizer deleted the gathering and the counts load again and answer with status 404 while the form is open
- **THEN** the form keeps every value and shows "This gathering no longer exists." with the link "To the gatherings" above it

### Requirement: Preview below the field of projects while the counts load
While the counts of a stored gathering load again, and after that load failed, the preview below the field of projects SHALL keep its sentence. When new counts arrive without an action of the organizer, the preview SHALL show its sentence for them and its live region SHALL announce nothing.

#### Scenario: Counts still loading
- **WHEN** a project is ticked, the preview shows its sentence and the counts load again without an answer
- **THEN** the sentence stays and the live region announces nothing

#### Scenario: Counts fail to load again
- **WHEN** a project is ticked, the preview shows its sentence and the counts fail to load again
- **THEN** the sentence stays

#### Scenario: Counts arrive
- **WHEN** new counts arrive while a project is ticked
- **THEN** the preview shows the sentence for that tick and the live region stays silent until the organizer changes a tick

### Requirement: Counts in the notice after a save
After a successful save of a new gathering that returns to the page of a project the form SHALL read the counts of the saved gathering and build the notice of the save from them. When that read fails, the save SHALL count as done and the notice SHALL show only its first sentence. After a save, a cancellation and a change of invitations, the client SHALL read the counts of the gathering again where it shows them.

#### Scenario: New gathering in a project with a line-up
- **WHEN** an organizer creates a gathering from the page of a project whose line-up has three active members
- **THEN** the page of the project shows "3 members of the line-up stand at it, not notified yet." in the notice, in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt."

#### Scenario: Counts fail after the save
- **WHEN** the gathering is saved and the read of its counts fails
- **THEN** the page of the project opens with the notice of `gathering-saved` and without a second sentence

### Requirement: Focus after cancelling a gathering
After a confirmed cancellation the button "Cancel gathering" is gone, so the focus SHALL move to the statement "Cancelled", in German "Abgesagt", in the head of the overview. The focus SHALL never stay on the body of the page.

#### Scenario: Focus on the statement
- **WHEN** an organizer confirms the question "Cancel Probe?" and the cancellation succeeds
- **THEN** the focus is on "Cancelled", in German "Abgesagt", in the head of the overview

### Requirement: Question before cancelling a gathering
"Cancel gathering", in German "Treffen absagen", SHALL open the question "Cancel {title}?", in German "{title} absagen?", as "Question before a destructive action" of `user-interface` describes. The button "Cancel gathering" SHALL stay on the page while the question is open.

#### Scenario: Question
- **WHEN** an organizer presses "Cancel gathering" on the overview of the gathering "Probe", for which the server counts `cancellationMails` 12
- **THEN** no request to cancel goes out and the question "Cancel Probe?", in German "Probe absagen?", shows, once the server has answered with the number, "12 members get the cancellation mail." and the buttons "Back", in German "Zurück", and "Cancel gathering"

#### Scenario: Confirm
- **WHEN** the organizer presses "Cancel gathering" in the question
- **THEN** the request to cancel goes out once, the question closes and the overview shows the gathering as cancelled

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to cancel goes out, the gathering stays open and "Cancel gathering" has the focus

### Requirement: Number of mails in the question before cancelling a gathering
When the question before cancelling a gathering opens, the client SHALL request the overview anew. Its answer SHALL set the description once, by the field `cancellationMails`: "12 members get the cancellation mail.", in German "12 Mitglieder bekommen die Mail zur Absage.", or "One member gets the cancellation mail.", in German "Ein Mitglied bekommt die Mail zur Absage.". When nobody gets the mail, the question SHALL have no description from then on.

#### Scenario: One mail

- **WHEN** an organizer presses "Cancel gathering" and the overview requested by the question carries `cancellationMails` 1
- **THEN** the question shows "One member gets the cancellation mail."

#### Scenario: No mail

- **WHEN** an organizer presses "Cancel gathering" and the overview requested by the question carries `cancellationMails` 0
- **THEN** the question has no description once that answer has arrived

#### Scenario: Members notified since the page loaded

- **WHEN** the page of a gathering loaded its overview with `cancellationMails` 0, another organizer then notifies 12 members and the organizer presses "Cancel gathering" on the unchanged page
- **THEN** the question opens with "Everyone who has a mail about it is informed by mail." and shows "12 members get the cancellation mail." once the overview it requested has arrived

#### Scenario: Later load of the overview

- **WHEN** the question shows "12 members get the cancellation mail." and the page behind it loads its overview again with `cancellationMails` 11
- **THEN** the question still shows "12 members get the cancellation mail."

### Requirement: Gathering cancelled behind the question
When the server refuses the cancellation because the gathering was cancelled or has ended meanwhile, the question SHALL close without an error and the overview SHALL load again. When the gathering was deleted meanwhile, the question SHALL stay open and say so, as "Something that no longer exists" of `user-interface` describes.

#### Scenario: Back after a cancellation by someone else
- **WHEN** another organizer cancels the gathering while the question is open, the overview loads again and the organizer presses "Back"
- **THEN** the question stayed open with its text until then, no request to cancel goes out and the focus is on "Cancelled"

#### Scenario: Cancelled meanwhile
- **WHEN** another organizer cancels the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows and the focus is on "Cancelled"

#### Scenario: Ended meanwhile
- **WHEN** the gathering ends while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows, the overview shows the gathering as ended and the focus is on the main heading

#### Scenario: Deleted meanwhile
- **WHEN** another organizer deletes the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question stays open and shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", with the link "To the gatherings", in German "Zu den Treffen"

### Requirement: Section to delete a gathering
The overview of a gathering SHALL show a section "Delete gathering", in German "Treffen löschen", below the section of invitations, in every state of the gathering, as soon as the gathering itself has loaded. It SHALL not wait for the responses. It SHALL hold the button "Delete gathering" and sit outside the page header.

#### Scenario: Section in every state
- **WHEN** an organizer opens an open gathering, a cancelled one and an ended one
- **THEN** each overview shows the heading "Delete gathering" with the button "Delete gathering", in German "Treffen löschen", with the variant `outline`, and the header of a cancelled or ended gathering still shows no "Edit gathering"

### Requirement: Question to delete a gathering
The button "Delete gathering" of the section "Delete gathering" SHALL open the question "Delete {title}?", in German "{title} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence as its description.

#### Scenario: Question
- **WHEN** an organizer presses "Delete gathering" on the overview of an open gathering "Probenwochenende" with 12 notified invitations
- **THEN** no request to delete goes out and the question "Delete Probenwochenende?", in German "Probenwochenende löschen?", shows "12 members get the cancellation mail. All responses are lost." and the buttons "Back", in German "Zurück", and "Delete gathering"

#### Scenario: Delete
- **WHEN** the organizer presses "Delete gathering" in the question
- **THEN** the request `DELETE /api/gatherings/{id}` goes out once and the gathering list opens

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out, the gathering stays and the section shows no message about it

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog, and the overview stays behind it

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion

### Requirement: Cancellation withdraws waiting mail about the invitation
When the cancellation of a gathering queues a cancellation mail to a member with an invitation there, Adunata SHALL delete the invitation mail and the reminder about that invitation that still wait in the outbox, in the same transaction. The member SHALL get the cancellation mail also when no earlier mail about the gathering arrived. A waiting mail of a project that names the gathering SHALL stay.

#### Scenario: Invitation mail and reminder wait
- **WHEN** an invitation mail or a reminder about a gathering to Clara still waits in the outbox and an organizer cancels the gathering
- **THEN** the outbox holds one waiting mail about her invitation, the cancellation mail

#### Scenario: Invitation mail already sent
- **WHEN** the invitation mail to Clara was sent and an organizer cancels the gathering
- **THEN** the sent entry stays in the outbox next to the waiting cancellation mail

#### Scenario: Member asked through a project
- **WHEN** a mail of a project that names the gathering to the asked member Clara still waits, she has no invitation there and an organizer cancels the gathering
- **THEN** the outbox holds the cancellation mail to Clara and still holds the mail of the project

### Requirement: Current projects in the list by date
By date, the gathering list SHALL start with the section "Current projects", in German "Aktuelle Projekte", as long as a current project exists. The section SHALL show one row per current project in the order of current projects and no gathering. Without a current project the section SHALL be left out.

#### Scenario: Sections by date
- **WHEN** an organizer opens the gathering list by date with a current project and a past gathering
- **THEN** the page shows the sections "Current projects", "Upcoming" and "Past" in this order

#### Scenario: Rows in the order of current projects
- **WHEN** project A was created before project B and both have no gathering, project C has its next gathering in two weeks and project D in one week, and an organizer opens the gathering list by date
- **THEN** "Current projects" shows the four rows B, A, D and C in this order and no row of a gathering

#### Scenario: Only past projects
- **WHEN** every project is past, a past gathering exists and an organizer opens the gathering list by date
- **THEN** the page shows the choice "Order" and the sections "Upcoming" and "Past", and neither "Current projects" nor the name of a past project as a link

#### Scenario: Current and past projects
- **WHEN** a current project and a past project exist and an organizer opens the gathering list by date
- **THEN** "Current projects" shows only the current project

### Requirement: Row of a current project in the list by date
A row SHALL hold the name of the project as its only link, to the page of the project, and, muted in small text, the span of the project as the head of its group by project writes it, or "No gatherings yet", in German "Noch keine Treffen". A name SHALL wrap and never be cut. In a wide list the spans SHALL stand in one column next to the names. In a narrow one a span that does not fit next to the name SHALL stand below it.

#### Scenario: Row with a span
- **WHEN** a current project has gatherings from 4 to 20 December 2026 and an organizer opens the gathering list by date
- **THEN** its row shows the name as a link to `/projects/<id>` and "Fri, December 4 – Sun, December 20, 2026" muted in small text

#### Scenario: Row of a project without a gathering
- **WHEN** a project has no gathering and an organizer opens the gathering list by date
- **THEN** its row shows the name as a link and "No gatherings yet", in German "Noch keine Treffen"

#### Scenario: Spans on a wide screen
- **WHEN** the list by date shows a project with a short name and a project with a name of 100 characters without spaces at 1280 px
- **THEN** both spans start at the same left edge to the right of the names, and the long name is visible in full over several lines

#### Scenario: Long name on a narrow screen
- **WHEN** the list by date shows a project with a name of 100 characters without spaces at 320 px, at 390 px and at 390 px with text at 200 %
- **THEN** the whole name is visible, the span stands below it and the page has no horizontal scrollbar

### Requirement: Values of a gathering checked on saving
On saving, the form SHALL refuse a missing title, first or last day with "Fill in this field.", a changed first day before today with "The first day cannot lie in the past." and a last day before the first day with "The last day cannot lie before the first day." It SHALL then send nothing and move the focus to the first refused field.

#### Scenario: Empty days
- **WHEN** an organizer fills in the title of a new gathering, leaves both days empty and presses "Save", on a phone or on a computer
- **THEN** both days show "Fill in this field." and nothing is sent

#### Scenario: First day in the past
- **WHEN** an organizer chooses yesterday as the first day in a native day field whose picker offers that day and presses "Save"
- **THEN** the first day shows "The first day cannot lie in the past." and nothing is sent

#### Scenario: Running gathering
- **WHEN** an organizer changes the title of a running gathering whose stored first day lies before today and presses "Save"
- **THEN** the form saves the gathering

#### Scenario: Places removed again
- **WHEN** an organizer removes every place of a stored gathering and presses "Save"
- **THEN** the form saves the gathering without a place

### Requirement: Last day to answer in a native day field
A day later than the day before the first day that a native day field for the last day to answer hands over SHALL stay in the field, empty the number and show "Choose a day up to March 13, 2027.", in German "Wähle einen Tag bis 13. März 2027.", with the latest possible day. The form SHALL send nothing while that day stands there and move the focus to it on saving. Clearing the field SHALL mean no deadline.

#### Scenario: Day too close to the gathering
- **WHEN** the first day is 14 March 2027, the deadline is 7 days and an organizer chooses 14 March 2027 in a native day field whose picker offers that day
- **THEN** the message shows, the number becomes empty and the field keeps 14 March 2027

#### Scenario: Save with a day too close to the gathering
- **WHEN** the organizer presses "Save" while the message shows
- **THEN** nothing is sent and the last day to answer has the focus

#### Scenario: First day moves behind the day
- **WHEN** the organizer changes the first day to 20 March 2027 while 14 March 2027 is refused as the last day to answer
- **THEN** the message disappears and the number becomes 6

#### Scenario: Earlier first day leaves no day
- **WHEN** 14 March is refused as the last day to answer and the organizer changes the first day to today
- **THEN** the field keeps 14 March and shows "No day to answer is left before the first day. Clear the field.", in German "Vor dem ersten Tag ist kein Tag für Antworten mehr frei. Leere das Feld."

#### Scenario: Cleared deadline
- **WHEN** an organizer clears the last day to answer on a phone
- **THEN** the number becomes empty and the form saves the gathering without a deadline

### Requirement: Form of a gathering in two groups
From a window of 74rem the form of a gathering SHALL show its data at the left and the field "Projects", in German "Projekte", with its preview at the right, as "Pages with two groups" of `user-interface` describes. It SHALL do so only while it shows the field. The form SHALL stay one card with a line of 1 px in the separator colour in the middle between the groups. The fields at the left SHALL be as wide as in the form with one group.

#### Scenario: Both sides of the threshold
- **WHEN** an organizer opens the form of a new gathering in an instance with a current project at 1184 px and at 1183 px, in a browser whose scroll bar takes no room
- **THEN** at 1184 px "Projects" stands right of "Title" in the same card, both names start at the same height within 1 px, and one line of 1 px stands between the groups
- **AND** at 1183 px "Projects" stands above "Title" in a card 34rem wide without that line
- **AND** the field "Title" has the same left edge and the same width at both widths within 1 px

#### Scenario: Card on a wide screen
- **WHEN** an organizer opens the form of an existing gathering in an instance with a current project at 1920 px
- **THEN** its card is 62rem wide and starts at the left edge of the main heading

#### Scenario: No project
- **WHEN** an organizer opens the form of a new gathering at 1920 px, once in an instance without projects and once in an instance with only past projects
- **THEN** the form is a card 34rem wide that starts with "Title", with no line and nothing beside it

#### Scenario: Long list of projects
- **WHEN** an organizer opens "More projects (8)", in German "Weitere Projekte (8)", at 1280 px
- **THEN** no field at the left changes its place

#### Scenario: Window changes while the form is in use
- **WHEN** an organizer ticks a project and enters a title at 1280 px, and the window narrows to 1000 px and widens again
- **THEN** the tick, the title and the focus stay

### Requirement: Buttons and messages of the form in two groups
While the form of a gathering shows two groups, its buttons SHALL stand at the left below the data and the message of a refused save below the buttons. The notice after saving SHALL stand at the right above the field "Projects", in German "Projekte". With one group the notice SHALL stand above the first field.

#### Scenario: Save and add another in a wide window
- **WHEN** an organizer chooses "Save & add another", in German "Speichern & Weiter", at 1280 px in an instance with a current project
- **THEN** the notice stands at the right above "Projects", and "Title" keeps its place in the card

#### Scenario: Long word in the title
- **WHEN** an organizer chooses "Save & add another" for a gathering with the title "Jahreshauptversammlungsprobenwochenende" at 1184 px
- **THEN** the title breaks inside the notice, and the page does not scroll sideways

#### Scenario: Save and add another in a narrow window
- **WHEN** an organizer chooses "Save & add another" at 390 px in an instance with a current project
- **THEN** the notice stands above "Projects", and "Projects" stands above "Title"

#### Scenario: Unexpected failure
- **WHEN** saving fails with status 500 at 1280 px
- **THEN** the message stands at the left below the buttons

### Requirement: One group in the step "Check the change"
The step "Check the change", in German "Änderung prüfen", SHALL show one group in the narrow column at every width.

#### Scenario: Step on a wide screen
- **WHEN** saving a gathering opens the step "Check the change" at 1920 px
- **THEN** its card is 34rem wide and has nothing beside it

### Requirement: Order of the focus in the form of a gathering
In two groups too the focus SHALL run through the whole field "Projects", in German "Projekte", at the right first and then through the data at the left from "Title" on. This order SHALL hold only while the right group holds nothing to fill in but the whole field "Projects" and both groups can be filled in any order. A change that adds a field at the right or makes one group depend on the other SHALL decide the order anew.

#### Scenario: Tab through the form
- **WHEN** an organizer presses Tab repeatedly from the main heading of the form of a new gathering, in an instance with two current projects, at 1280 px and at 390 px
- **THEN** at both widths the focus goes to both checkboxes of "Projects" and then to "Title"

#### Scenario: Content of the right group
- **WHEN** someone looks for controls in the right group of the form of a gathering before anything is saved
- **THEN** all of them belong to the `fieldset` with the `legend` "Projects", and no element of the form has a `tabindex` above 0

#### Scenario: Data before projects
- **WHEN** an organizer fills in the data at 1280 px, then ticks a project and saves, and does so once more with the tick first
- **THEN** both times the gathering is stored with the same data and the ticked project

### Requirement: Check of the texts of a gathering in the client
The form of a gathering SHALL refuse, before it sends anything, a title of more than 200 characters, a place of more than 200 characters, more than 20 places, a description of more than 5000 characters and a control character in the title, a place or the description. In the description a line break and a tab SHALL stay allowed. Each refusal SHALL show the message that the form shows when the server refuses the field for that reason.

#### Scenario: Title that is too long
- **WHEN** an organizer saves a gathering whose title has 201 characters
- **THEN** Adunata sends no request and the field of the title has `aria-invalid="true"` and the focus and shows the message for a title that is too long

#### Scenario: Place that is too long
- **WHEN** an organizer saves a gathering with a place of 201 characters
- **THEN** Adunata sends no request and the field of the places shows "A place has at most 200 characters.", in German "Ein Ort hat höchstens 200 Zeichen."

#### Scenario: Too many places
- **WHEN** an organizer saves a gathering with 21 places
- **THEN** Adunata sends no request and the field of the places shows "A gathering has at most 20 places.", in German "Ein Treffen hat höchstens 20 Orte."

#### Scenario: Description that is too long
- **WHEN** an organizer saves a gathering with a description of 5001 characters
- **THEN** Adunata sends no request and the field of the description shows the message for a description that is too long

#### Scenario: Control character in the title
- **WHEN** an organizer saves a gathering whose title holds a tab between two words
- **THEN** Adunata sends no request and the field of the title shows the message that the form shows when the server refuses the title with the code `invalid`

#### Scenario: Limits that the server accepts
- **WHEN** an organizer saves a gathering with a title of 200 characters, 20 places of 200 characters each and a description of 5000 characters on two lines
- **THEN** the form sends the request

### Requirement: Times of a gathering
A gathering SHALL have either only its days or a start time on its first day and an end time on its last day, each in whole minutes. Adunata SHALL refuse a gathering with only one of the two times, with status 422 and the error code `timeRequired` on the end that has none.

#### Scenario: Gathering with times
- **WHEN** an organizer creates a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** Adunata stores the gathering with both times

#### Scenario: Gathering without times
- **WHEN** an organizer creates a gathering from 12 to 14 March 2027 without times
- **THEN** Adunata stores the gathering with its days only

#### Scenario: Only a start time
- **WHEN** a request gives the start of a gathering with a time and its end as a day
- **THEN** Adunata refuses it with the error code `timeRequired` on `end` and stores nothing

#### Scenario: Times removed
- **WHEN** an organizer changes a gathering with times and sends start and end as days
- **THEN** Adunata stores the gathering without times

### Requirement: Time zones of a gathering
Each time of a gathering SHALL have a time zone, named as the IANA time zone database names it, such as `Europe/Berlin`. The start and the end MAY have different time zones. Adunata SHALL store the time on the wall and the name of the zone, spelled as the database spells it, and no offset. It SHALL refuse a name it does not know with status 422 and the error code `unknownTimeZone` on that end.

#### Scenario: Two time zones
- **WHEN** an organizer creates a gathering that starts at 08:00 in Europe/Berlin and ends two days later at 21:00 in Europe/Lisbon
- **THEN** Adunata stores each time with its zone

#### Scenario: Unknown time zone
- **WHEN** a request names the time zone `Europe/Wernigerode` for the start
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `start`

#### Scenario: Unknown time zone of the end
- **WHEN** a request names the time zone `Europe/Wernigerode` for the end
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `end`

#### Scenario: Other spelling of a name
- **WHEN** a request names the time zone `europe/berlin`
- **THEN** Adunata stores `Europe/Berlin`, so that the zone counts as the same one everywhere

#### Scenario: Time on the wall stays
- **WHEN** an organizer stores a start at 18:00 in Europe/Berlin and reads the gathering again
- **THEN** the start is 18:00 in Europe/Berlin

### Requirement: Names that stand for a time zone
Adunata SHALL know a time zone only by an IANA name in the form `Area/City`, such as `Europe/Berlin`, where the area is a continent or an ocean, or by `UTC`. A text names a time zone by its city, which other names do not have. `Etc/UTC` SHALL count as `UTC`.

#### Scenario: Name without a city
- **WHEN** a request names the time zone `Etc/GMT+2`, `CET` or `US/Central` for the start
- **THEN** Adunata refuses it with the error code `unknownTimeZone` on `start`

### Requirement: End of a gathering after its start
With times the end SHALL be a later moment than the start, compared with the offset of each time in its zone. Adunata SHALL refuse another order with status 422 and the error code `notAfterStart` on `end`. The last day SHALL NOT lie before the first day, whatever the zones.

#### Scenario: Same day and same zone
- **WHEN** a gathering of one day starts at 18:00 and ends at 15:00, both in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Same moment
- **WHEN** a gathering of one day starts and ends at 18:00 in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Earlier digits and later moment
- **WHEN** a gathering of one day starts at 18:00 in Europe/Berlin and ends at 17:30 in Europe/Lisbon
- **THEN** Adunata stores it, because 17:30 in Lisbon is 18:30 in Berlin

#### Scenario: Later digits and earlier moment
- **WHEN** a gathering of one day starts at 18:00 in Europe/Lisbon and ends at 18:30 in Europe/Berlin
- **THEN** Adunata refuses it with the error code `notAfterStart` on `end`

#### Scenario: Last day before the first day across the date line
- **WHEN** a gathering starts on 2 January at 10:00 in Asia/Tokyo and ends on 1 January at 20:00 in Pacific/Honolulu
- **THEN** Adunata refuses it with the error code of a last day before the first day

### Requirement: Rules in days ignore the times
The times of a gathering SHALL NOT change whether it has begun or ended, when its deadline for responses passes, whether its first day lies in the past or the span of a project. These rules SHALL count the first and the last day in the time zone of the instance. The first and the last day of a project SHALL stay days without a time.

#### Scenario: Begun before the start time
- **WHEN** a gathering starts today at 20:00 and it is 08:00 in the time zone of the instance
- **THEN** the gathering has begun

#### Scenario: Gathering in a far time zone
- **WHEN** the instance has the time zone Europe/Berlin and a gathering starts on 12 March 2027 at 09:00 in Asia/Tokyo
- **THEN** the gathering has begun once 12 March 2027 begins in Europe/Berlin

#### Scenario: Deadline
- **WHEN** a gathering with a deadline of 7 days gets a start time
- **THEN** its last day to answer stays the same day

#### Scenario: Span of a project
- **WHEN** a project holds one gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the project begins on 12 March 2027 and ends on 14 March 2027, without a time

### Requirement: Start and end of a gathering in the API
Every answer of the API that names the days of a gathering SHALL carry `start` and `end`. Each SHALL be an object with `date` for a gathering without times, or with `dateTime` and `timeZone` for a gathering with times. `date` of `end` SHALL be the last day itself. A request that creates or changes a gathering SHALL take the same two objects. The export of member data SHALL keep `firstDay` and `lastDay`.

#### Scenario: Whole days
- **WHEN** an organizer reads a gathering from 12 to 14 March 2027 without times
- **THEN** `start` is `{"date": "2027-03-12"}` and `end` is `{"date": "2027-03-14"}`

#### Scenario: Times
- **WHEN** an organizer reads a gathering from 12 March 2027 at 18:00 to 14 March 2027 at 15:00, both in Europe/Berlin
- **THEN** `start` is `{"dateTime": "2027-03-12T18:00:00+01:00", "timeZone": "Europe/Berlin"}` and `end` is `{"dateTime": "2027-03-14T15:00:00+01:00", "timeZone": "Europe/Berlin"}`

#### Scenario: Answer behind a personal link
- **WHEN** a member reads that gathering through the personal link
- **THEN** the gathering carries the same `start` and `end`

#### Scenario: Export
- **WHEN** an organizer exports the data of a member invited to that gathering
- **THEN** the gathering in the file holds `firstDay` `2027-03-12` and `lastDay` `2027-03-14` and no time

### Requirement: Offset of a time in the API
`dateTime` SHALL be an RFC 3339 string with seconds `00`. An answer SHALL always carry the offset that the zone has at that time. A request MAY leave the offset out when it names `timeZone`.

#### Scenario: Summer and winter
- **WHEN** an organizer reads a gathering that starts on 5 July 2027 at 18:00 in Europe/Berlin
- **THEN** `dateTime` of `start` is `2027-07-05T18:00:00+02:00`

#### Scenario: Request without an offset
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata stores 18:00 in Europe/Berlin

### Requirement: Refused forms of start and end in the API
Adunata SHALL refuse, with status 422 on that end, an offset other than the one that an answer would give for that time with the error code `offsetMismatch`, a `dateTime` without `timeZone` with `required` and seconds other than `00` with `invalid`. It SHALL refuse an object that holds `date` together with `dateTime` or `timeZone` with `invalid`.

#### Scenario: Offset that does not fit
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00+02:00", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata refuses it with the error code `offsetMismatch` on `start`

#### Scenario: Later offset of a repeated time
- **WHEN** a request gives `start` as `{"dateTime": "2027-10-31T02:30:00+01:00", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata refuses it with the error code `offsetMismatch` on `start`

#### Scenario: Time without a time zone
- **WHEN** a request gives `start` as `{"dateTime": "2027-03-12T18:00:00+01:00"}`
- **THEN** Adunata refuses it with the error code `required` on `start`

#### Scenario: Day with a time zone
- **WHEN** a request gives `start` as `{"date": "2027-03-12", "timeZone": "Europe/Berlin"}`
- **THEN** Adunata refuses it with the error code `invalid` on `start`

#### Scenario: Seconds
- **WHEN** a request gives `dateTime` `2027-03-12T18:00:30+01:00`
- **THEN** Adunata refuses it with the error code `invalid` on that end

### Requirement: Time that the clock skips or repeats
A time that does not exist in its zone, because the clocks go forward, SHALL be stored as entered, and an answer SHALL give it the offset that held before the change. A time that exists twice, because the clocks go back, SHALL get the earlier of its two offsets.

#### Scenario: Skipped time
- **WHEN** an organizer stores a start on 28 March 2027 at 02:30 in Europe/Berlin and reads the gathering
- **THEN** `dateTime` of `start` is `2027-03-28T02:30:00+01:00`

#### Scenario: Repeated time
- **WHEN** an organizer stores a start on 31 October 2027 at 02:30 in Europe/Berlin and reads the gathering
- **THEN** `dateTime` of `start` is `2027-10-31T02:30:00+02:00`

### Requirement: Time zone of the instance for a page without a session
The answers of `GET /api/invitation` and `GET /api/project` SHALL carry the time zone of the instance as `instanceTimeZone`, so that a page behind a link can decide whether it names a time zone.

#### Scenario: Personal link
- **WHEN** a member opens a personal link in an instance with the time zone Europe/Berlin
- **THEN** the answer of `GET /api/invitation` holds `instanceTimeZone` `Europe/Berlin`

#### Scenario: Link to a project
- **WHEN** a member opens the link to a project in that instance
- **THEN** the answer of `GET /api/project` holds `instanceTimeZone` `Europe/Berlin`

### Requirement: Time fields in the form of a gathering
The form of a gathering SHALL show a time field "Start (optional)", in German "Beginn (freiwillig)", beside the first day and a time field "End (optional)", in German "Ende (freiwillig)", beside the last day. Both SHALL start empty and take every minute. They SHALL carry no hint and, while they have no error, no accessible description. The day strip SHALL stay below this block and show days only.

#### Scenario: Time that the other one requires
- **WHEN** an organizer enters 18:00 as the start and leaves the end empty
- **THEN** "End" carries `aria-required="true"`

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** "Start" and "End" are empty and have no `aria-describedby`, no hint stands below them and the form shows no checkbox for time zones

#### Scenario: Order of the fields
- **WHEN** an organizer presses Tab from "First day" on
- **THEN** the focus runs through "Start", "Last day" and "End" in this order

#### Scenario: Narrow window with enlarged text
- **WHEN** an organizer opens the form at 390 px with text at 200 %
- **THEN** each time field stands below its day and above the next day, and the page does not scroll sideways

#### Scenario: Two groups
- **WHEN** an organizer opens the form at 1280 px in an instance with a current project
- **THEN** the time fields stand in the left group below "Description"

#### Scenario: Last day moves with the first day
- **WHEN** start and end hold 18:00 and 15:00 and the organizer moves the first day
- **THEN** the last day follows as before and both times stay

### Requirement: Checkbox for other time zones
Once a time is set, the form SHALL show the checkbox "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone", with the hint "Without the tick, both are in Berlin time.", in German "Ohne Häkchen gilt für beide die Ortszeit Berlin.", that names the city of the time zone of the instance. Without the tick both times SHALL hold in the time zone of the instance.

#### Scenario: Time entered
- **WHEN** an organizer enters 18:00 as the start
- **THEN** the checkbox appears without a tick and the form shows no field for a time zone

#### Scenario: Save without the tick
- **WHEN** an organizer saves a gathering with times and without the tick in an instance with the time zone Europe/Berlin
- **THEN** Adunata stores both times in Europe/Berlin

### Requirement: Fields for the time zones behind the checkbox
With the tick the form SHALL show the fields "Time zone of the start", in German "Zeitzone des Beginns", and "Time zone of the end", in German "Zeitzone des Endes", below the checkbox. Removing the tick SHALL hide them and keep every time as entered. The tick SHALL be set when the form opens a stored gathering with a time zone that differs from the one of the instance.

#### Scenario: Tick set
- **WHEN** the organizer sets the tick
- **THEN** both fields appear below the checkbox, the focus stays on the checkbox and no field above it moves

#### Scenario: Tick removed
- **WHEN** an organizer who chose Europe/Helsinki for the start at 18:00 removes the tick and saves
- **THEN** Adunata stores 18:00 in the time zone of the instance
- **AND** setting the tick again in the same open form shows Europe/Helsinki again

#### Scenario: Stored gathering with another zone
- **WHEN** an organizer opens the form of a stored gathering whose end lies in Europe/Helsinki in an instance with the time zone Europe/Berlin
- **THEN** the tick is set and the fields show "Berlin (UTC+1)" and "Helsinki (UTC+2)"

#### Scenario: Stored gathering in the zone of the instance
- **WHEN** an organizer opens the form of a stored gathering whose times both lie in the time zone of the instance
- **THEN** the checkbox shows without a tick

### Requirement: Defaults of the time zones in the form
The time zone of the start SHALL start with the time zone of the instance and the time zone of the end with the one of the start. While both are equal, a change of the time zone of the start SHALL set the time zone of the end too and announce "Time zone of the end set to Helsinki", in German "Zeitzone des Endes auf Helsinki gesetzt". A change of a time zone SHALL never change a time.

#### Scenario: End follows the start
- **WHEN** both fields show Berlin and the organizer chooses Helsinki as the time zone of the start
- **THEN** the time zone of the end shows Helsinki and a screen reader announces the change

#### Scenario: End chosen on its own
- **WHEN** the time zone of the end is Tallinn, the one of the start is Berlin and the organizer chooses Helsinki as the time zone of the start
- **THEN** the time zone of the end stays Tallinn

#### Scenario: Digits stay
- **WHEN** the start is 18:00 and the organizer changes its time zone
- **THEN** the start stays 18:00

### Requirement: Times checked on saving
On saving, the form SHALL refuse a start without an end with "Enter the end too, or clear the start.", in German "Gib auch das Ende an oder leere den Beginn.", at "End", and an end without a start with "Enter the start too, or clear the end.", in German "Gib auch den Beginn an oder leere das Ende.", at "Start". It SHALL then send nothing and move the focus to the first refused field.

#### Scenario: Only a start
- **WHEN** an organizer enters 18:00 as the start, leaves the end empty and presses "Save"
- **THEN** "End" shows "Enter the end too, or clear the start." and has the focus, and nothing is sent

#### Scenario: Both times cleared
- **WHEN** an organizer clears both times of a stored gathering and presses "Save"
- **THEN** the form saves the gathering without times

### Requirement: Half-typed time checked on saving
On saving, the form SHALL refuse a time field that holds only a part of a time with "Enter the full time, such as 18:00.", in German "Gib die Uhrzeit vollständig an, zum Beispiel 18:00.", and send nothing, so that a gathering is not stored without times unnoticed.

#### Scenario: Only the hours
- **WHEN** an organizer types only the hours of the end and presses "Save"
- **THEN** "End" shows "Enter the full time, such as 18:00." and has the focus, and nothing is sent

### Requirement: Order of start and end checked on saving
On saving, the form SHALL compare start and end as moments. With one time zone for both it SHALL refuse an end that is not later with "The end must lie after the start. Choose a later time or a later day.", in German "Das Ende muss nach dem Beginn liegen. Wähle eine spätere Uhrzeit oder einen späteren Tag.", at "End", and send nothing.

#### Scenario: End before start on one day
- **WHEN** an organizer enters 18:00 and 15:00 for a gathering of one day and presses "Save"
- **THEN** "End" shows "The end must lie after the start. Choose a later time or a later day." and has the focus

### Requirement: Order of start and end in two time zones checked on saving
With two different time zones the form SHALL refuse an end that is not a later moment than the start with "With these time zones the end does not lie after the start. Check the times and the time zones.", in German "Mit diesen Zeitzonen liegt das Ende nicht nach dem Beginn. Prüfe Uhrzeiten und Zeitzonen.", at "End", and send nothing.

#### Scenario: Later digits and earlier moment
- **WHEN** a gathering of one day starts at 18:00 in Lisbon and ends at 18:30 in Berlin and the organizer presses "Save"
- **THEN** "End" shows "With these time zones the end does not lie after the start. Check the times and the time zones."

#### Scenario: Earlier digits in a zone further west
- **WHEN** a gathering of one day starts at 18:00 in Berlin and ends at 17:30 in Lisbon and the organizer presses "Save"
- **THEN** the form saves the gathering

### Requirement: Messages of the time fields
A message about a time SHALL stand below the row of its day and its time in the full width of the row. Only the refused field SHALL carry the edge in the error colour and refer to the message. When day and time of one row are both refused, the message of the day SHALL stand first. A message SHALL go away as soon as the form accepts the times, also when another field than its own changed. For the order of start and end that is a change of a day, a time, the tick or a time zone.

#### Scenario: Message below the row
- **WHEN** "End" is refused at 390 px
- **THEN** its message is as wide as the row of "Last day" and "End", and only "End" has the edge in the error colour

#### Scenario: Advice of the message followed
- **WHEN** "End" shows "Enter the end too, or clear the start." and the organizer clears the start
- **THEN** the message disappears

#### Scenario: Time zone changed after a wrong order
- **WHEN** "End" shows the message about the order in two time zones and the organizer chooses a time zone of the start with which the end lies after it
- **THEN** the message disappears

#### Scenario: Time that is still wrong
- **WHEN** "End" shows the message about the order and the organizer enters another end that still lies before the start
- **THEN** the message stays

### Requirement: Time zone refused by the server
A time zone that the server refuses SHALL show "This time zone is unknown. Choose another one.", in German "Diese Zeitzone ist unbekannt. Wähle eine andere.", below its own field and not below the other one, and the tick SHALL be set so that the field shows. Choosing another zone SHALL remove the message.

#### Scenario: Refused time zone of the end
- **WHEN** the server refuses the time zone of the end with the error code `unknownTimeZone`
- **THEN** the field "Time zone of the end" shows "This time zone is unknown. Choose another one." and has the focus

### Requirement: Times kept by Save & add another
After "Save & add another", in German "Speichern & Weiter", the form SHALL keep the times, the tick and the time zones, as it keeps title, places and deadline, and empty the days.

#### Scenario: Next gathering
- **WHEN** an organizer saves a gathering from 18:00 to 21:30 in Helsinki with "Save & add another"
- **THEN** the form shows empty days, 18:00, 21:30, the tick and Helsinki in both fields

### Requirement: Times in a row of the gathering list
A row of a gathering with times SHALL show the times in the compact form of `user-interface` in a line of its own below the places and above the line of the projects, small and muted. The date block SHALL stay as it is. A row of a gathering without times SHALL show no such line, unless its days are marked. With marked days the line SHALL carry the mark, as "Marked days beside their days" of `user-interface` says.

#### Scenario: Row with times
- **WHEN** an organizer opens the list with a gathering from Friday 18:00 to Sunday 15:00
- **THEN** its row shows "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00", below the places

#### Scenario: Row without times
- **WHEN** the list holds a gathering without times whose days are not marked
- **THEN** its row looks as it does without this requirement

#### Scenario: Marked days with times
- **WHEN** the days of the gathering from Friday 18:00 to Sunday 15:00 are marked
- **THEN** its row shows "Probably Fri 18:00 to Sun 15:00", in German "Voraussichtlich Fr., 18:00 bis So., 15:00"

#### Scenario: Marked days without times
- **WHEN** the list holds a gathering from 12 to 14 March without times and with marked days
- **THEN** its row shows "Probably March 12 to 14", in German "Voraussichtlich 12. bis 14. März", below the places

### Requirement: Times in the notice after a save
The notice after saving a gathering with times SHALL name it with the short form of `user-interface` in place of the span of days.

#### Scenario: Saved gathering
- **WHEN** an organizer saves "Rehearsal weekend" from 12 March 2027 at 18:00 to 14 March 2027 at 15:00
- **THEN** the notice reads "Rehearsal weekend, Fri, March 12, 18:00 – Sun, March 14, 2027, 15:00 saved."

### Requirement: Times in the cancellation mail
The cancellation mail of a gathering with times SHALL name the times in its subject and in its sentence in the short form of `user-interface`, and below its day strip in the full form, in the HTML part and in the text part. The calendar file that it carries SHALL hold the times.

#### Scenario: Subject
- **WHEN** an organizer cancels "Concert tour" from 5 July 2027 at 18:00 to 18 July 2027 at 14:00, both in Europe/Helsinki, in an instance with the time zone Europe/Berlin
- **THEN** the subject reads "Cancelled: Concert tour, Mon, July 5, 18:00 – Sun, July 18, 2027, 14:00 (both Helsinki time)", in German "Abgesagt: Konzertreise, Mo., 5. Juli, 18:00 – So., 18. Juli 2027, 14:00 (beides Ortszeit Helsinki)"

#### Scenario: Sentence
- **WHEN** an organizer cancels "Sectional rehearsal" in Springfield on 19 June 2027 from 10:00 to 17:00
- **THEN** the mail reads "Sectional rehearsal in Springfield, Sat, June 19, 2027, 10:00–17:00, does not take place. There is nothing more for you to do."

#### Scenario: Gathering without times
- **WHEN** an organizer cancels a gathering without times
- **THEN** the mail reads as it does without this requirement

### Requirement: Order of gatherings on one day
Where gatherings are ordered by their first day, gatherings with the same first day SHALL come in the order of their start times as the clock on the wall shows them, and a gathering without times SHALL come before them. This order SHALL hold in every list, on the pages of a project and in the mails of a project. A list that names the latest gathering first SHALL reverse it as a whole, so that the evening concert stands above the morning rehearsal.

#### Scenario: Rehearsal and concert on one day
- **WHEN** an organizer creates a concert on 19 June 2027 from 19:00 to 21:00 and then a rehearsal on the same day from 10:00 to 13:00
- **THEN** the list of gatherings names the rehearsal above the concert

#### Scenario: Gathering without times on that day
- **WHEN** a third gathering on 19 June 2027 has no times
- **THEN** it stands above the rehearsal

#### Scenario: List with the latest gathering first
- **WHEN** that day has passed and an organizer opens the year among the past gatherings
- **THEN** the list names the concert, then the rehearsal and then the gathering without times

### Requirement: Time zone that the browser does not know in the form
When the browser does not know a time zone of the form, the form SHALL still open and save. It SHALL then skip its own check of the order of start and end and let the server decide.

#### Scenario: Instance in a zone the browser lacks
- **WHEN** an organizer opens the form of a gathering with times in a browser that does not know the time zone of the instance
- **THEN** the form opens, and a save sends the times to the server without the check of their order

### Requirement: Place that follows
Where a page of a member or a mail names the places of a gathering in its place line, a gathering without a place SHALL show "Place to follow", in German "Ort folgt", in their stead, followed by month and year as with a place. This SHALL hold for the response page, the cards behind a link to a project and every mail about a gathering, also for a cancelled gathering.

#### Scenario: Response page without a place
- **WHEN** a member opens the personal link of a gathering without a place in March 2027
- **THEN** the italic line above the title reads "Place to follow, March 2027", in German "Ort folgt, März 2027"

#### Scenario: Place added later
- **WHEN** an organizer adds the place "Köln" to this gathering through its form and the member opens the link again
- **THEN** the line reads "Köln, March 2027", in German "Köln, März 2027"

### Requirement: Cancellation mail without a place
The sentence of the cancellation mail SHALL name title and span and no place when the gathering has none. The place line of the mail SHALL read as "Place that follows" says.

#### Scenario: Cancelled before the place was known
- **WHEN** an organizer cancels "Probenwochenende" without a place and without times from 12 to 14 March 2027
- **THEN** both parts read "Probenwochenende, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** both parts show the place line "Place to follow, March 2027", in German "Ort folgt, März 2027"

### Requirement: Stored gatherings without a place
The database SHALL accept a gathering with an empty list of places. An upgrade SHALL leave the places of every stored gathering unchanged.

#### Scenario: Upgrade
- **WHEN** an instance with a gathering at "Köln" and "Düsseldorf" is upgraded
- **THEN** the gathering still has these two places in this order, and an organizer can remove both and save

### Requirement: Cancel in the form of a stored gathering
"Cancel", in German "Abbrechen", in the form that changes a stored gathering SHALL store nothing and return to the view whose row opened the form, which is the gathering list or the page of a project. Without such a view it SHALL open the page of the gathering. The target SHALL NOT depend on the history of the browser and SHALL stay the same after a reload of the form.

#### Scenario: Cancel returns to the gathering
- **WHEN** an organizer chooses "Edit gathering" on the page of the gathering with the id 1, changes the title and presses "Cancel"
- **THEN** the address `/gatherings/1` opens and the gathering keeps its stored title

#### Scenario: Cancel after opening the address of the form
- **WHEN** an organizer opens the address `/gatherings/1/edit` directly and presses "Cancel"
- **THEN** the address `/gatherings/1` opens

#### Scenario: Cancel returns to the gathering list
- **WHEN** an organizer chose "By date", opens the form from a row of the gathering list, changes the title and presses "Cancel"
- **THEN** the gathering list opens by date and the gathering keeps its stored title

#### Scenario: Cancel returns to the page of a project
- **WHEN** an organizer opens the form from a row on the page of the project with the id 7 and presses "Cancel"
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel after a reload
- **WHEN** an organizer opens the form from a row of the gathering list, reloads the page and presses "Cancel"
- **THEN** the gathering list opens

### Requirement: Open years across tabs and without storage
When an organizer opens or closes a year in one tab and the browser stores it, the same section of the gathering list in every other open tab of the same browser SHALL follow without a reload. When the browser refuses to store it, Adunata SHALL keep the choice until the page reloads or another tab stores a choice for that section, also while the organizer visits other pages.

#### Scenario: Year closed in another tab
- **WHEN** the gathering list by date is open in two tabs with 2025 open and an organizer closes 2025 in one of them
- **THEN** 2025 is closed in the other tab too

#### Scenario: Refused year lasts across pages
- **WHEN** the browser refuses to write to the storage of the device and an organizer closes 2025 in the list by date, opens another page and returns to the gathering list
- **THEN** 2025 is still closed

### Requirement: Areas of the page of a gathering
The gathering SHALL be critical for its page. The responses and the section of the invitations SHALL each be an area of their own. Both SHALL need the overview, and the section of an open gathering in a project SHALL also need the line-up at the gathering and the sections.

#### Scenario: Gathering in a project
- **WHEN** an open gathering in a project has loaded and nothing else has an answer after 1 second
- **THEN** the section reads "At this gathering", in German "An diesem Treffen", and shows a skeleton and an enabled "Cancel gathering"

### Requirement: Parts of the page of a gathering that need only the gathering
As soon as the gathering is there, the head of its page SHALL stand complete, and so SHALL the heading of the section of the invitations, "Cancel gathering", in German "Treffen absagen", where the gathering offers it, and the heading and the button of "Delete gathering", in German "Treffen löschen". Every control of the page SHALL stay. The links to the previous and the next gathering SHALL follow "Links to other gatherings without the list of gatherings" instead.

#### Scenario: Only the gathering is there
- **WHEN** an open gathering without a project has loaded and its overview has no answer after 1 second
- **THEN** the page shows the head with "Edit gathering", in German "Treffen bearbeiten", the skeleton of the responses, the heading "Invitations", in German "Einladungen", with a skeleton below it and an enabled "Cancel gathering", and the heading "Delete gathering" with its enabled button

### Requirement: Skeleton of the responses
The skeleton of the responses SHALL show, in this order, the card of the summary, the staffing if the ensemble has sections, the search field in its real width, the filters, the sorting and rows at least down to the lower edge of the window.

#### Scenario: Order of the parts
- **WHEN** the device knows from the last load that the ensemble has sections and the responses are missing after 1 second at 1280 px and at 390 px
- **THEN** the parts stand in this order and the section of the invitations begins below the lower edge of the window

### Requirement: Skeleton of the page of a gathering
While the gathering itself is missing after 1 second, the page SHALL show a skeleton of the head and of the responses. The sections of the invitations and of the deletion SHALL not show yet, because their headings and buttons depend on the gathering. The browser tab SHALL show the name in the header alone.

#### Scenario: Head is missing
- **WHEN** an organizer opens a gathering and the gathering has no answer after 1 second
- **THEN** the main area shows the skeleton of the head and of the responses, and neither "Invitations" nor "Delete gathering"

### Requirement: Failure of the responses of a gathering
When the responses fail, a card with the heading "Responses", in German "Rückmeldungen", SHALL hold the failure in their place. After a retry that works the focus SHALL go to the heading of the summary, or to the main heading of the page when the gathering has no invitation.

#### Scenario: Overview answers with an error
- **WHEN** the server answers the request for the overview with status 500, and once more when the request gets no answer
- **THEN** the head, "Cancel gathering", in German "Treffen absagen", and "Delete gathering", in German "Treffen löschen", stay usable and the card "Responses" shows the failure with "Try again"

#### Scenario: Responses load again
- **WHEN** the organizer presses "Try again" in that card and the overview loads
- **THEN** the responses show and the heading such as "18 of 24 have answered", in German "18 von 24 haben geantwortet", has the focus

### Requirement: Deletion while the responses are missing
While the responses load, a bar SHALL stand for the sentence of consequence. The question, and after a failure of the responses also the section, SHALL say "Everyone who has a mail about it is informed by mail. All responses are lost.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert. Alle Rückmeldungen gehen verloren." For a cancelled or ended gathering they SHALL say only "All responses are lost.", in German "Alle Rückmeldungen gehen verloren."

#### Scenario: Delete while the responses load
- **WHEN** an organizer presses "Delete gathering" on an open gathering whose responses have no answer after 1 second
- **THEN** a bar stands above the button, the question opens with both sentences as its description, and its confirmation deletes the gathering

#### Scenario: Delete after the responses failed
- **WHEN** the responses of an open gathering failed
- **THEN** the section shows both sentences above the enabled button and no failure of its own

#### Scenario: Cancelled gathering
- **WHEN** the responses of a cancelled gathering, and once more of an ended one, failed
- **THEN** the section shows only "All responses are lost."

### Requirement: Projects that show and fail to load again
A list of projects that the form of a gathering already shows SHALL keep its checkboxes and ticks when it fails to load again, and the warning about the last state of `user-interface` SHALL stand above the page.

#### Scenario: List of projects that shows fails to load again
- **WHEN** the form shows the projects with Sommer ticked, the list loads again and gets no answer
- **THEN** the checkboxes stay with Sommer ticked, the field holds no "Try again" and the warning stands above the page

### Requirement: Error at a field whose projects fail to load
An error at the field "Projects", in German "Projekte", such as that of a deleted project, SHALL stay in the field with the checkboxes and SHALL keep the focus when the list of projects then fails to load again. The list may still offer the deleted project, and the server refuses it again.

#### Scenario: List of projects fails after a refused save
- **WHEN** an organizer saves a gathering with the project Sommer, the server refuses it because Sommer was deleted meanwhile, and the list of projects then fails to load again
- **THEN** the form shows one field "Projects" with its checkboxes and "The project Sommer no longer exists. Its tick is removed. Save again.", in German "Das Projekt Sommer gibt es nicht mehr. Sein Häkchen ist entfernt. Speichere noch einmal.", this error keeps the focus and the warning about the last state stands above the page

### Requirement: Empty gathering list
Without any gathering and any project the gathering list SHALL show, in place of its sections and their headings, a card with the title "No gatherings yet", in German "Noch keine Treffen", the sentence "All gatherings with their responses stand here.", in German "Hier stehen alle Treffen mit ihren Antworten.", and the link "Create gathering", in German "Treffen anlegen", with the variant `primary`. The head of the page SHALL then hold "Create project" alone.

#### Scenario: New ensemble
- **WHEN** an organizer opens the gathering list while no gathering and no project exists
- **THEN** the page shows the card with "No gatherings yet" as `h2`, its sentence and "Create gathering", which opens `/gatherings/new`, and neither "Upcoming" nor "Past" nor the choice "Order", and the page holds "Create gathering" exactly once and "Create project" in its head

#### Scenario: Only a past gathering
- **WHEN** the only gathering has ended and no project exists
- **THEN** the page shows no card, "Upcoming" with "No upcoming gatherings." and "Past" with the year of the gathering, and "Create gathering" stands in the head of the page

#### Scenario: Only a project
- **WHEN** one project and no gathering exists
- **THEN** the page shows no card and shows the choice "Order", and "Create gathering" stands in the head of the page

#### Scenario: Last gathering deleted
- **WHEN** an organizer deletes the only gathering while no project exists
- **THEN** the gathering list shows the notice of the deletion with the focus on it and the card below it

### Requirement: Question before cancelling while the number of mails is unknown
Until the overview that the question before a cancellation requests has arrived, and for as long as the question is open when that request fails or its answer holds no number, its description SHALL read "Everyone who has a mail about it is informed by mail.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert.". A number that the page loaded before SHALL not change that. An answer that arrives after the confirming press SHALL not change the description.

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" before the overview has loaded
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail." until the overview it requested has arrived, and then follows its number

#### Scenario: Reload failed after a notification
- **WHEN** an organizer notified the line-up of a gathering whose overview carried `cancellationMails` 0, the overview then failed to load again, the organizer chooses "Cancel gathering" and the request of the question fails too
- **THEN** the question says "Everyone who has a mail about it is informed by mail." and keeps that text

#### Scenario: Older number on the page
- **WHEN** the page loaded its overview with `cancellationMails` 0, an organizer chooses "Cancel gathering" and the request of the question has no answer yet
- **THEN** the question says "Everyone who has a mail about it is informed by mail."

#### Scenario: Answer after the confirmation
- **WHEN** an organizer confirms the question before its request for the overview has an answer, and an overview with `cancellationMails` 0 arrives while the cancellation still runs
- **THEN** the question still says "Everyone who has a mail about it is informed by mail."

### Requirement: Members counted in the question before a cancellation
The number in the question before a cancellation SHALL include asked members to whom a mail of a project named the gathering and SHALL leave out members who are neither notified nor named.

#### Scenario: Asked member and member not notified
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering in a project with 3 notified invitations, one invitation that is neither notified nor named in a mail, and one asked member to whom a mail of the project named the gathering
- **THEN** the question reads "4 members get the cancellation mail." once the overview it requested has arrived

#### Scenario: Nobody gets a mail
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering whose only invitation is not notified and not named in a mail
- **THEN** the question shows its title and its two buttons and has no description once the overview it requested has arrived

### Requirement: Data of the form of a gathering
The list of projects and, for a stored gathering, its counts SHALL be critical for the form of a gathering. When one of them fails as the form opens, also while the client holds older data of it, the page SHALL show the notice of "Page that does not load" of `user-interface` in place of the form. When the counts answer with status 404, the page for a missing record SHALL show.

#### Scenario: List of projects fails
- **WHEN** an organizer opens the form of a new gathering, and once more the form of a stored one, and `GET /api/projects` fails
- **THEN** the page shows "The page is not loading right now" with "Try again" and no form

#### Scenario: Counts fail
- **WHEN** an organizer opens the form of a stored gathering and its counts fail to load
- **THEN** the page shows "The page is not loading right now" with "Try again" and no form

#### Scenario: Retry from the page of a project
- **WHEN** an organizer opens the form of a new gathering from the page of the project Sommer, the list of projects fails, the organizer presses "Try again" and the list loads
- **THEN** the form opens with Sommer ticked

#### Scenario: Older list without the project of origin
- **WHEN** the client holds an older list of projects without Sommer, an organizer opens the form of a new gathering from the page of Sommer and the list fails to load again
- **THEN** the page shows "The page is not loading right now", so no gathering is saved without Sommer

### Requirement: Links to the previous and the next gathering
The page of a gathering SHALL offer a link to the page of the previous gathering and one to the page of the next, also when the gathering is cancelled or has ended. The two SHALL run through all gatherings, whether upcoming, past or cancelled, and SHALL not depend on a project or on the page the organizer came from.

#### Scenario: Step forward and back
- **WHEN** an organizer opens the second of three gatherings and follows the link to the next one and there the link to the previous one
- **THEN** the page of the third gathering opens and then the page of the second

#### Scenario: From past to upcoming
- **WHEN** an organizer opens the latest past gathering while an upcoming one exists
- **THEN** its next gathering is the first upcoming one, whose previous gathering is that past one

#### Scenario: Cancelled gathering between two others
- **WHEN** the gathering after the opened one is cancelled
- **THEN** the link to the next gathering leads to the cancelled one, whose page offers both links and no "Edit gathering"

#### Scenario: Opened from a project
- **WHEN** an organizer opens a gathering from the page of its project and the next gathering in time lies in no project
- **THEN** the link to the next gathering leads to the one without a project

### Requirement: Order of the previous and the next gathering
The links SHALL follow the start of the gatherings, earliest first. Gatherings of the same first day SHALL follow the requirement "Order of gatherings on one day". Gatherings with the same start SHALL follow each other in the order they were created.

#### Scenario: Same start
- **WHEN** three gatherings without times have the same first day and an organizer follows the link to the next gathering from the first to the last and then goes back with the link to the previous one
- **THEN** each of the three opens once in each direction, in reverse order on the way back

#### Scenario: Long gathering that still runs
- **WHEN** a gathering from 1 to 30 June still runs on 20 June and another one from 10 to 11 June has ended
- **THEN** the ended gathering is the next one after the running gathering

#### Scenario: Changed first day
- **WHEN** an organizer moves the first of three gatherings behind the other two and saves
- **THEN** on its page the previous gathering is the one that was last before, and the link to the next gathering is disabled

### Requirement: Look of the links to the previous and the next gathering
Both links SHALL stand on one line above the place and the title, the previous one at the left and the next one at the right edge of the page. Each SHALL take at most half of the width, be at least 2.75rem high and show the title of its target in 0.875rem on one line, cut with an ellipsis where it does not fit. An arrow to the left SHALL stand before the previous title and an arrow to the right after the next one, never cut.

#### Scenario: Long titles on a narrow screen
- **WHEN** both neighbours have titles of 100 characters without spaces and an organizer opens the gathering at 1280 px, at 390 px, at 320 px and at 390 px with text at 200 %
- **THEN** both links stand on one line, each title ends with an ellipsis, both arrows are visible in full and the page does not scroll sideways

#### Scenario: Head below the links
- **WHEN** an organizer opens an open gathering at 390 px
- **THEN** place, title and "Edit gathering" stand below the links as they do without them, and "Edit gathering" is still the first control after the main heading

### Requirement: Names of the links to the previous and the next gathering
The links SHALL stand in a navigation named "Previous and next gathering", in German "Voriges und nächstes Treffen". Their accessible names SHALL be "Previous gathering: {title}" and "Next gathering: {title}", in German "Voriges Treffen: {title}" and "Nächstes Treffen: {title}", with the whole title. A screen reader SHALL not read the arrows.

#### Scenario: Screen reader
- **WHEN** a screen reader reads the link to the next gathering "Rehearsal weekend in Drübeck", whose title is cut on the screen
- **THEN** it reads "Next gathering: Rehearsal weekend in Drübeck", in German "Nächstes Treffen: Rehearsal weekend in Drübeck"

### Requirement: No previous or no next gathering
At the first gathering the link to the previous one and at the last gathering the link to the next one SHALL be disabled. A disabled link SHALL keep its place and its arrow, read "Previous gathering" or "Next gathering", in German "Voriges Treffen" or "Nächstes Treffen", in the muted text colour without an underline, and SHALL react to neither pointer nor keyboard. A screen reader SHALL read it as a disabled link.

#### Scenario: First gathering
- **WHEN** an organizer opens the earliest of several gatherings
- **THEN** "Previous gathering" is a disabled link without an address that Tab skips, and the link to the next gathering works

#### Scenario: Only gathering
- **WHEN** an organizer opens the only gathering
- **THEN** both links are disabled

### Requirement: Text of a disabled link to another gathering
The text of a disabled link to the previous or the next gathering SHALL wrap instead of being cut. The row MAY grow for it when the text is enlarged.

#### Scenario: Text of a disabled link on a narrow screen
- **WHEN** an organizer opens the only gathering at 390 px with text at 200 %
- **THEN** "Previous gathering" and "Next gathering" show in full and the page does not scroll sideways

### Requirement: Links to other gatherings without the list of gatherings
The page of a gathering SHALL request the list of gatherings together with its other data. While that list is missing after 1 second, when it has failed, and when it lacks an opened gathering that exists, both links SHALL be disabled. At text of 100 % the row SHALL keep its height when the list arrives. When a list that the client already holds fails to load again, the links SHALL keep its targets. The row SHALL show neither a skeleton nor a failure nor the warning about the last state.

#### Scenario: List is missing
- **WHEN** the gathering and its areas have loaded and the list of gatherings has no answer after 1 second
- **THEN** the page shows with both links disabled, and once the list arrives they lead to the neighbours and, at text of 100 %, the main heading has not moved

#### Scenario: List fails
- **WHEN** the server answers the request for the list of gatherings with status 500
- **THEN** both links are disabled, the rest of the page stays usable and no failure shows

#### Scenario: List fails to load again
- **WHEN** the links lead to both neighbours, the list of gatherings loads again and the server answers with status 500
- **THEN** both links keep their targets, and the page shows neither a failure nor the warning about the last state

#### Scenario: Gathering that the list does not hold
- **WHEN** the client holds a list from before the opened gathering was created
- **THEN** both links are disabled until the list has loaded again

### Requirement: Actions while the list of gatherings loads again
Cancelling a gathering, deleting it and taking a member back SHALL not wait for the list of gatherings to load again. After a deletion the list SHALL open without the deleted gathering, also before it has loaded again, and each project in it SHALL show the span of its remaining gatherings. Until the list opens, the links to the previous and the next gathering SHALL keep their targets.

#### Scenario: List loads again after a cancellation or a deletion
- **WHEN** the page of a gathering has the list of gatherings, an organizer cancels or deletes the gathering and the list then gets no answer
- **THEN** the question closes after the cancellation, and after the deletion the list of gatherings opens with the gatherings loaded before, without the deleted one

#### Scenario: Span of a project after a deletion
- **WHEN** an organizer deletes the last gathering of a project that has an earlier one and the list of gatherings then gets no answer
- **THEN** the project shows the span of the earlier gathering in the list

#### Scenario: Links between a deletion and the list
- **WHEN** the links lead to both neighbours, an organizer deletes the gathering and its page still shows while the list of gatherings opens
- **THEN** both links keep their targets

#### Scenario: List loads again after a member was taken back
- **WHEN** an organizer chooses "Take back" for a member and the list of gatherings then gets no answer
- **THEN** the notice names the member and the focus moves as it does with an answer

### Requirement: Edit action in a row
A row of a gathering that is neither cancelled nor ended SHALL offer a link that opens the form of that gathering, in the gathering list by date and by project and on the page of a project. It SHALL show only an icon, have no visible edge and carry the accessible name "Edit {title}", in German "{title} bearbeiten". A row of a cancelled or ended gathering SHALL offer no such link.

#### Scenario: Gathering list in both orders
- **WHEN** an organizer opens the gathering list with the upcoming gathering "Rehearsal weekend" in a current project, by project and then by date
- **THEN** its row offers the link "Edit Rehearsal weekend", in German "Rehearsal weekend bearbeiten", in both orders, and the link opens the form of that gathering

#### Scenario: Page of a project
- **WHEN** an organizer opens the page of a project with five upcoming gatherings and opens "More upcoming gatherings (2)"
- **THEN** each of the five rows offers the link to edit its gathering

#### Scenario: Gathering that runs today
- **WHEN** the first day of a gathering has begun, its last day has not passed and it is not cancelled
- **THEN** its row offers the link to edit it

#### Scenario: Cancelled or ended gathering
- **WHEN** the gathering list or the page of a project shows the row of a cancelled gathering, also one whose first day still lies ahead, or of an ended gathering
- **THEN** the row offers no link to edit it

### Requirement: Place of the edit action in a row
The edit action SHALL stand at the end of the row, on a narrow and on a wide screen. Where the row is too narrow for the title to stand beside it, it SHALL stand at the right below the state of the responses. In a list whose rows stand in columns, the states of the responses SHALL share one right edge, also when only some rows offer the action.

#### Scenario: Phone
- **WHEN** a row with the edit action is shown at 320 px and at 390 px
- **THEN** the action stands to the right of the title inside the row, is at least 44 px wide and high, and the page has no horizontal scrollbar

#### Scenario: Enlarged text
- **WHEN** a row with the edit action is shown at 390 px with text at 150 %, at 170 % and at 200 %
- **THEN** the action stands inside the row below the state of the responses and the page has no horizontal scrollbar

#### Scenario: Cancelled gathering between others
- **WHEN** the gathering list at 1280 px shows a cancelled and an upcoming gathering in the group of one project
- **THEN** the states of the responses of both rows end at the same right edge, and the action stands to the right of it in the row of the upcoming gathering

### Requirement: Notice after saving from the gathering list
After a save returned to the gathering list, the list SHALL show the notice "{title}, {span} saved.", in German "{title}, {span} gespeichert.", as a success alert below its head and SHALL move the focus to it. The title SHALL travel in the state of the navigation, never in the address of the page. Opening the gathering list any other way SHALL show no such notice.

#### Scenario: Return after saving
- **WHEN** an organizer opens the form of "Probe" on 5 December 2026 from the gathering list, changes the title to "Generalprobe" and saves
- **THEN** the gathering list shows "Generalprobe, Sat, December 5, 2026 saved." with the focus on it and lists the gathering with its new title

#### Scenario: Back to the list
- **WHEN** the gathering list shows the notice, the organizer opens a gathering and goes back with the Back button of the browser
- **THEN** the gathering list shows no notice

### Requirement: Destination of Save in the form of a stored gathering
"Save" in the form that changes a stored gathering SHALL go where "Cancel in the form of a stored gathering" leads, also when the gathering no longer lies in the project whose page opened the form.

#### Scenario: Save returns to the gathering list
- **WHEN** an organizer opens the form that changes a gathering from a row of the gathering list and saves
- **THEN** the gathering list opens in the order it was shown in

#### Scenario: Save returns to the page of a project
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer and saves
- **THEN** the page of the project Sommer opens

#### Scenario: Tick of the project removed
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer, removes the tick of Sommer and saves
- **THEN** the page of the project Sommer opens, names the saved gathering in its notice and no longer lists it

#### Scenario: Save after the question about the mail
- **WHEN** an organizer opens the form from a row of the gathering list, changes the first day of a gathering with a member to tell, saves and answers the question about the mail
- **THEN** the gathering list opens with the notice that names the saved gathering

#### Scenario: Save after the project was refused as deleted
- **WHEN** an organizer opens the form that changes a gathering from a row on the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer saves again
- **THEN** the gathering list opens with the notice that names the saved gathering

### Requirement: Deleted project whose page opened the form of a stored gathering
Once the server refused the project whose page opened the form of a stored gathering as deleted, or when the first list of projects does not hold it, the gathering list SHALL take the place of the page of the project for "Cancel" and "Save".

#### Scenario: Project refused as deleted
- **WHEN** an organizer opens the form from a row on the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the gathering list opens

#### Scenario: Project deleted meanwhile
- **WHEN** an organizer opens the form from a row on the page of a project, another organizer deletes the project and the organizer presses "Cancel" once the data of the project is out of date
- **THEN** the page for a missing record of `user-interface` shows and reads "Perhaps the project was deleted."

### Requirement: Suggested titles and places
The fields "Title", in German "Titel", and "Places (optional)", in German "Orte (freiwillig)", SHALL suggest titles and places of all stored gatherings, whether upcoming, past or cancelled, in the form of a new and of a stored gathering. A title or a place that no gathering has SHALL stay possible, and choosing a suggestion SHALL never be required.

#### Scenario: Title of a past gathering
- **WHEN** a past gathering is titled "Regular rehearsal" and an organizer types "reg" into "Title" in the form of a new gathering
- **THEN** a list below the field suggests "Regular rehearsal"

#### Scenario: Form of a stored gathering
- **WHEN** another gathering has the place "Wernigerode" and an organizer opens the form of a stored gathering and types "wer" into the field of the places
- **THEN** a list below the field suggests "Wernigerode"

#### Scenario: New value
- **WHEN** an organizer types the title "Summer party" and the place "Harzburg", which no gathering has, and saves
- **THEN** Adunata stores the gathering with "Summer party" and "Harzburg"

### Requirement: Own values of an edited gathering
The form of a stored gathering SHALL NOT count the title and the places of that gathering for the suggestions, so it suggests only values that another gathering has.

#### Scenario: Value of the edited gathering only
- **WHEN** only one gathering has the place "Wernigerodee" and an organizer opens this entry for changes in its form and deletes the last "e"
- **THEN** no list shows

### Requirement: Opening the suggestions
The list SHALL open when an organizer types and at least one suggestion fits the typed text. The focus, text that the form fills in and an entry opened for changes SHALL NOT open it before the organizer types. Without typed text or without a fitting suggestion no list and no message SHALL show.

#### Scenario: Focus alone
- **WHEN** an organizer stores a gathering with "Save & add another", in German "Speichern & Weiter", and the focus is on the title
- **THEN** no list shows until the organizer types

#### Scenario: Entry opened for changes
- **WHEN** another gathering has the place "Köln" and an organizer opens the entry "Köln" for changes with Backspace
- **THEN** no list shows, and after the organizer deletes the "n" the list suggests "Köln"

#### Scenario: Nothing fits
- **WHEN** an organizer types "xyz" and no title has these letters
- **THEN** no list and no message shows

#### Scenario: Only spaces
- **WHEN** an organizer types a space into the empty title
- **THEN** no list shows

### Requirement: Search of the suggestions
A suggestion SHALL fit when it holds the typed characters in their order, also with other characters between them. Case and spaces around the typed text SHALL not matter.

#### Scenario: Part of a value
- **WHEN** a gathering has the place "Parish hall Wernigerode" and an organizer types "WERNI" into the field of the places
- **THEN** the list suggests "Parish hall Wernigerode"

#### Scenario: Letter doubled
- **WHEN** a gathering has the place "Salzburg" and an organizer types "saal"
- **THEN** the list does not suggest "Salzburg"

#### Scenario: Letter left out
- **WHEN** a gathering has the place "Köln" and an organizer types "kln"
- **THEN** the list suggests "Köln"

### Requirement: Order and number of the suggestions
The list SHALL show at most 5 suggestions, the closest match first. A value that starts with the typed text SHALL stand before one with a later word that starts with it, that one before a value that holds it only inside a word, and that one before a value with other characters between the typed ones. Equally close values SHALL stand by the number of gatherings that have them, the highest first, and then by the alphabet of the language that Adunata shows.

#### Scenario: Match before frequency
- **WHEN** five gatherings are titled "Dress rehearsal", one is titled "Rehearsal weekend" and an organizer types "reh"
- **THEN** "Rehearsal weekend" stands before "Dress rehearsal"

#### Scenario: Frequency between equal matches
- **WHEN** one gathering is titled "Rehearsal", three are titled "Rehearsal weekend" and an organizer types "reh"
- **THEN** "Rehearsal weekend" stands before "Rehearsal"

#### Scenario: More than five
- **WHEN** seven different titles start with "Reh" and an organizer types "reh"
- **THEN** the list shows five of them

### Requirement: Values left out of the suggestions
Values that differ only in case SHALL give one suggestion, in the spelling that most gatherings have, and SHALL count together. Between equally frequent spellings the one with the upper case first SHALL show. The field of the places SHALL not suggest a place that is already an entry of the field, without regard to case, nor a stored place with a comma, because no gathering can be saved with it.

#### Scenario: Two spellings
- **WHEN** two gatherings have the place "Köln", one has "köln" and an organizer types "k"
- **THEN** the list suggests "Köln" once and not "köln"

#### Scenario: Chosen place
- **WHEN** the field holds the entry "köln", other gatherings have the places "Köln" and "Königswinter" and an organizer types "kö"
- **THEN** the list suggests only "Königswinter"

#### Scenario: Stored place with a comma
- **WHEN** a gathering has the stored place "Music academy, Springfield" and an organizer types "music"
- **THEN** the list does not suggest it

### Requirement: Keys of the suggestions
The list SHALL open without a marked suggestion, and typing SHALL remove the mark. The arrow keys down and up SHALL mark the next and the previous suggestion, go on at the other end of the list and leave the focus and the typed text as they are. Enter SHALL choose the marked suggestion and not save the form. Without a mark every key SHALL work as without the list. The pointer SHALL never mark a suggestion.

#### Scenario: Choose with the keyboard
- **WHEN** the list below the title suggests "Rehearsal weekend" first and the organizer presses the arrow key down and Enter
- **THEN** the title reads "Rehearsal weekend", the list is closed, the focus is in the title and nothing is saved

#### Scenario: Enter without a mark in the title
- **WHEN** a valid form shows suggestions below the title, none is marked and the organizer presses Enter
- **THEN** Adunata saves the gathering with the typed title

#### Scenario: Enter without a mark in the places
- **WHEN** an organizer types "Hal", the list suggests "Halle" without a mark and the organizer presses Enter
- **THEN** the field shows the entry "Hal"

#### Scenario: Up from the typed text
- **WHEN** the list shows three suggestions without a mark and the organizer presses the arrow key up
- **THEN** the third suggestion is marked

### Requirement: Repeats of a held Enter
While an organizer holds Enter in "Title" or in the field of the places, only the first press SHALL count. Its repeats SHALL do nothing, with or without a marked suggestion and whether the list is open or not.

#### Scenario: Enter held on a marked suggestion
- **WHEN** a valid form suggests "Rehearsal" below the title, the organizer marks it and holds Enter
- **THEN** the title reads "Rehearsal" and nothing is saved

### Requirement: Choosing a suggestion
A click, a tap or Enter on a suggestion SHALL choose it, close the list and keep the focus in the field. In "Title" it SHALL replace the typed text. In the field of the places it SHALL become an entry in place of the typed text, at the position where typed text would become one, and SHALL be announced like any added place.

#### Scenario: Click on a place
- **WHEN** an organizer types "wer" into the field of the places and clicks the suggestion "Wernigerode"
- **THEN** the field shows the entry "Wernigerode" and no entry "wer", the input is empty and has the focus, and the status element reads "Wernigerode added.", in German "Wernigerode hinzugefügt."

#### Scenario: Changed place keeps its position
- **WHEN** the field holds "Köln" and "Düsseldorf", the organizer opens "Köln", replaces the text by "bo" and chooses the suggestion "Bonn"
- **THEN** the field holds "Bonn" and "Düsseldorf" in this order

### Requirement: Closing the suggestions
Escape, leaving the field, a press beside the field and the list, saving and turning the typed text into an entry SHALL close the list without choosing a suggestion, also a marked one. Escape SHALL keep the typed text and the focus. The next typed character SHALL open the list again.

#### Scenario: Escape
- **WHEN** the list below the field of the places is open for "wer" and the organizer presses Escape
- **THEN** the list is closed, the input still holds "wer" and has the focus, and typing "n" opens the list again

#### Scenario: Tab with a marked suggestion
- **WHEN** an organizer types "wer" into the field of the places, marks "Wernigerode" and presses Tab
- **THEN** the list is closed, the field shows the entry "wer" and the focus is on the next field

#### Scenario: Refused save
- **WHEN** the list below the title is open, no first day is chosen and the organizer presses Enter without a mark
- **THEN** the list is closed and the focus is on the first day

### Requirement: Suggestions for screen readers
Both inputs SHALL be comboboxes with a list of suggestions, named by their label, that say whether the list is open and which suggestion is marked. The list SHALL carry the name of its field. The hint, the sentence about the keys and the announcements of the places SHALL stay.

#### Scenario: Marked suggestion
- **WHEN** an organizer types "reg" into the title and presses the arrow key down
- **THEN** the title is an expanded combobox named "Title", in German "Titel", whose active descendant is the selected option "Regular rehearsal" in a listbox of the same name

#### Scenario: Closed list
- **WHEN** the list is closed
- **THEN** the combobox is not expanded and names neither a list nor an active descendant

### Requirement: Look of the suggestions
The list SHALL be as wide as its field and lie inside the window. A suggestion SHALL be at least 2.75rem high and break its text instead of cutting it. A list that is higher than the room SHALL scroll and keep the marked suggestion in view. The marked suggestion SHALL have an outline in the highlight colour while the operating system forces its own colours.

#### Scenario: Narrow window with enlarged text
- **WHEN** a gathering has a title of 100 characters without spaces and an organizer types its first letters at 390 px with text at 200 %
- **THEN** the list lies inside the window, the title wraps inside its suggestion and the page does not scroll sideways

### Requirement: Form without the list of gatherings
The form SHALL not wait for the list of gatherings, neither when it opens nor when it saves. While that list is missing or has failed, both fields SHALL work without suggestions, and no failure SHALL show.

#### Scenario: List fails
- **WHEN** an organizer opens the form of a new gathering, the server answers the request for the list of gatherings with status 500 and the organizer fills the form and saves
- **THEN** no list and no failure shows, and Adunata stores the gathering

#### Scenario: Save before the first answer
- **WHEN** an organizer stores "Winter party" with "Save & add another" before the first request for the list of gatherings has its answer
- **THEN** Adunata requests the list again after that answer, and typing "win" into the title suggests "Winter party" once the new answer is there

#### Scenario: List without an answer after the save
- **WHEN** the suggestions have loaded, an organizer stores a gathering with "Save & add another" and the list of gatherings then gets no answer
- **THEN** the form is ready for the next gathering, and the title still has suggestions

### Requirement: Marks of a gathering
A gathering SHALL carry two independent marks, one that its start and end are not fixed yet and one that its places are not fixed yet. The API SHALL carry `daysProbable` wherever it carries `start` and `end` of a gathering and `placesProbable` wherever it carries its `places`. In `GatheringInput` an absent mark SHALL mean that it is not set. Start and end SHALL stay required.

#### Scenario: One mark
- **WHEN** an organizer creates a gathering at "Harz" with `placesProbable` true and without `daysProbable`
- **THEN** reading it returns `placesProbable` true and `daysProbable` false

#### Scenario: New gathering with marks
- **WHEN** an organizer creates a gathering with both marks
- **THEN** Adunata stores it and queues no mail

#### Scenario: Marked days without a day
- **WHEN** an organizer saves a gathering with `daysProbable` true and without a first day
- **THEN** Adunata refuses the save as it does without the mark

### Requirement: Places not fixed need a place
A gathering without a place SHALL carry no mark of the places. A save with `placesProbable` true and no place SHALL succeed and store the mark as not set.

#### Scenario: Save without a place
- **WHEN** a request changes a gathering without invited members to `places` `[]` and `placesProbable` true
- **THEN** the answer has status 200 and holds `placesProbable` false

#### Scenario: Last place removed
- **WHEN** an organizer removes the only place of a gathering with marked places, saves, and later adds the place "Harz" in a new visit to the form
- **THEN** the checkbox of the places has no tick

### Requirement: Marked gathering works like any other
Apart from `gathering-changes`, a mark SHALL change no rule about a gathering. Members SHALL see a marked gathering, get invitations to it and answer it. The order of the lists, the last day to answer and whether a gathering has begun or ended SHALL follow the entered days.

#### Scenario: Answer to a marked gathering
- **WHEN** a member opens the personal link of a gathering with both marks and accepts
- **THEN** Adunata stores the response as for a gathering without marks

#### Scenario: Marked days in the past
- **WHEN** the last day of a gathering with marked days has passed
- **THEN** the gathering is past in every list

### Requirement: Stored gatherings without marks
An upgrade SHALL leave both marks of every stored gathering unset and SHALL queue no mail.

#### Scenario: Upgrade
- **WHEN** an instance with an invited member and a gathering at "Harz" is upgraded and an organizer then saves the gathering with only a new title
- **THEN** both marks are not set and the save raises no question about a mail

### Requirement: Checkboxes for the marks in the form
The form of a gathering SHALL show the checkbox "Not fixed yet", in German "Stehen noch nicht fest", directly below the field of the places, and the checkbox "Not fixed yet", in German "Steht noch nicht fest", below start and end and above the day strip. Neither SHALL carry a hint or an accessible description.

#### Scenario: New gathering
- **WHEN** an organizer opens the form for a new gathering
- **THEN** both checkboxes have no tick, no `aria-describedby` and no text below them that explains them

#### Scenario: Stored marks
- **WHEN** an organizer opens the form of a gathering whose days are marked and whose places are not
- **THEN** only the checkbox below start and end has a tick

### Requirement: Accessible names of the checkboxes for the marks
The accessible name of the checkbox below the field of the places SHALL be "Not fixed yet: places", in German "Stehen noch nicht fest: Orte", and that of the checkbox below start and end "Not fixed yet: start and end", in German "Steht noch nicht fest: Beginn und Ende".

#### Scenario: Names that differ
- **WHEN** a person who uses a screen reader lists the checkboxes of the form
- **THEN** the list holds "Not fixed yet: places" and "Not fixed yet: start and end", in German "Stehen noch nicht fest: Orte" and "Steht noch nicht fest: Beginn und Ende", while the visible labels hold no place, start or end

### Requirement: Checkbox of the places without a place
The checkbox of the places SHALL be disabled and show no tick while the field of the places holds neither an entry nor typed text. A tick set before SHALL come back when the field holds a place again before the gathering is saved or the form is left.

#### Scenario: Form without a place
- **WHEN** an organizer opens the form for a new gathering
- **THEN** the checkbox of the places is disabled, and it can be ticked as soon as the organizer types "Harz"

#### Scenario: Place replaced
- **WHEN** an organizer ticks the checkbox, removes the only place and enters "Celle"
- **THEN** the checkbox is disabled without a tick in between and has its tick again with "Celle"

#### Scenario: Only place opened for changes
- **WHEN** an organizer opens the only place of a gathering with marked places for changes
- **THEN** the checkbox stays enabled and keeps its tick

### Requirement: Marks after Save & add another
After "Save & add another", in German "Speichern & Weiter", the form SHALL keep the mark of the places as the save stored it and clear the mark of start and end.

#### Scenario: Next gathering
- **WHEN** an organizer saves a new gathering at "Harz" with both checkboxes ticked through "Save & add another"
- **THEN** the form shows "Harz" with the tick of the places, empty days and no tick below start and end

#### Scenario: Next gathering after one without a place
- **WHEN** an organizer ticks the checkbox of the places, removes the only place, saves through "Save & add another" and enters "Celle" for the next gathering
- **THEN** the checkbox of the places has no tick

#### Scenario: Refused save
- **WHEN** Adunata refuses such a save
- **THEN** both ticks stay

### Requirement: Marked places in a line with the month
Where the month and the year follow the places in one line, that line SHALL start with month and year when the places are marked, followed by a comma and the marked places. This SHALL hold for the overview of a gathering, the response page, the cards behind a link to a project and the place line of every mail. The line SHALL never show the mark of the days.

#### Scenario: Marked place
- **WHEN** a member opens the personal link of a gathering in March 2027 at "Harz" with marked places
- **THEN** the italic line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"

#### Scenario: Several marked places in a mail
- **WHEN** Adunata invites a member to a gathering in March 2027 at "Hannover" and "Celle" with marked places
- **THEN** the place line of both parts reads "March 2027, probably Hannover and Celle", in German "März 2027, voraussichtlich Hannover und Celle"

#### Scenario: Only the days are marked
- **WHEN** only the days of a gathering in March 2027 at "Harz" are marked
- **THEN** the line reads "Harz, March 2027", in German "Harz, März 2027"

### Requirement: Marked places in a row of the gathering list
A row of the gathering list, also on the page of a project, SHALL show marked places as "Probably Harz", in German "Voraussichtlich Harz".

#### Scenario: Two marked places
- **WHEN** an organizer opens the list with a gathering at "Hannover" and "Celle" with marked places
- **THEN** its row shows "Probably Hannover and Celle", in German "Voraussichtlich Hannover und Celle"

### Requirement: Marks in the cancellation mail
The cancellation mail SHALL show the marks in its subject, its place line, its full date and its sentence. The English sentence SHALL leave out marked places, as it does for a gathering without a place, because "in" does not go with the mark.

#### Scenario: Cancelled with both marks
- **WHEN** an organizer cancels "Probenwochenende" at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** the subject reads "Cancelled: Probenwochenende, probably March 12–14, 2027", in German "Abgesagt: Probenwochenende, voraussichtlich 12.–14. März 2027"
- **AND** both parts hold the place line "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz", and the sentence "Probenwochenende, probably March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, voraussichtlich 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

### Requirement: Failure of the section of the invitations
The section of the invitations SHALL find out from the overview whether anybody is invited. When data that it needs fail, the failure SHALL stand below its heading and "Cancel gathering", in German "Treffen absagen", SHALL stay. Data that only the section needs SHALL not make the responses fail.

#### Scenario: Overview fails
- **WHEN** the overview of an open gathering without a project fails
- **THEN** the responses and the section "Invitations", in German "Einladungen", each show the failure, the section does not say whether anybody is invited, and "Try again" in one of them loads the overview for both

#### Scenario: Only the line-up fails
- **WHEN** the line-up at an open gathering in a project fails and its overview loads
- **THEN** the responses show, and the section "At this gathering", in German "An diesem Treffen", shows the failure and "Cancel gathering"

#### Scenario: Overview and line-up fail
- **WHEN** the overview of an open gathering in a project and its line-up fail and an organizer presses "Try again" in the card "Responses", in German "Rückmeldungen"
- **THEN** only the overview loads, and the section keeps its failure

#### Scenario: Data that the gathering does not need
- **WHEN** the line-up or the sections fail on the page of a gathering without a project
- **THEN** the section "Invitations" shows no failure

### Requirement: No failure between the deletion of a gathering and the list
From the success of the deletion of a gathering until the gathering list opens, no area of the page SHALL newly show a failure. When the client holds the gathering list already, it SHALL open as "Actions while the list of gatherings loads again" says. Otherwise it SHALL open once it has loaded.

#### Scenario: Responses answer after the deletion
- **WHEN** an organizer deletes a gathering whose responses still load, the deletion succeeds, the responses then answer with status 404 and the gathering list has never had an answer
- **THEN** the page shows no failure, and the gathering list opens once it has loaded

#### Scenario: Sections fail after the deletion
- **WHEN** an organizer deletes an open gathering in a project while the sections still load, the deletion succeeds and that request then fails before the gathering list has had its first answer
- **THEN** the section of the invitations keeps its skeleton and the page shows no failure

#### Scenario: Responses are gone while the deletion shows its sign
- **WHEN** the button of the deletion has just begun to show that it runs, the responses answer with status 404 and the deletion succeeds before that sign has stood for its shortest time
- **THEN** the page shows no failure until the gathering list opens

### Requirement: Head of the gathering list while the list loads
While the list loads, the head of the page SHALL show "Gatherings", in German "Treffen", "Create project", in German "Projekt anlegen", and "Create gathering", in German "Treffen anlegen". "Create gathering" SHALL leave the head only once the answer says that neither a gathering nor a project exists, as "Empty gathering list" requires.

#### Scenario: List without an answer
- **WHEN** an organizer opens the gathering list and it has no answer after 1 second
- **THEN** both links stand in the head, and "Create gathering" opens `/gatherings/new`

#### Scenario: Nothing exists
- **WHEN** the list then answers without a gathering and without a project
- **THEN** the head holds "Create project" alone and the card "No gatherings yet", in German "Noch keine Treffen", holds "Create gathering"

### Requirement: Skeleton of the gathering list
The skeleton of the gathering list SHALL be one section, a heading and a card with five rows. Each row SHALL have the date block, two lines, the numbers of the responses and the place of the button to edit. The skeleton SHALL show no second section, because not every list has one. The rows are an estimate and MAY move when the list arrives.

#### Scenario: Device that knows no projects
- **WHEN** the device does not know that projects exist and the gathering list has no answer after 1 second at 1280 px and at 390 px
- **THEN** the skeleton shows one heading and one card with five rows, and no place for the choice "Order", in German "Ordnen"

#### Scenario: Parts stay in place
- **WHEN** the list then answers with one upcoming gathering and no project
- **THEN** the heading and the card have the same top edge before and after, within 1 px

### Requirement: Gathering list after a change while it loads again
When the gathering list opens after an organizer deleted a project or saved a stored gathering and the client holds an older list, the page SHALL show that list with the change, also before it has loaded again. After the deletion of a project the list SHALL show neither the project nor its name at a gathering. After a save the row SHALL show the saved gathering, also in a project that the older list lacks.

#### Scenario: Project deleted
- **WHEN** the client holds the gathering list, an organizer deletes the project Sommer with one upcoming gathering and the list has no new answer after 1 second
- **THEN** the gathering list shows the notice of the deletion, no project Sommer and the gathering below "Without project", in German "Ohne Projekt"

#### Scenario: Gathering saved
- **WHEN** an organizer opens the form from a row of the gathering list, changes the title, saves and the list has no new answer after 1 second
- **THEN** the gathering list shows the notice with the new title and the row with the new title

#### Scenario: List answered from before the save
- **WHEN** an organizer saves a new title while the first request of the gathering list still runs, and that request then answers with the old title
- **THEN** the gathering list shows the row with the new title, also before it has loaded again

#### Scenario: Gathering moved into an unknown project
- **WHEN** the client holds a gathering list without the project Winter, an organizer moves a gathering from Sommer into Winter and the list in the order "By project", in German "Nach Projekt", has no new answer after 1 second
- **THEN** the gathering list shows the project Winter with the days of the gathering and the gathering below it, and Sommer with "No gatherings yet", in German "Noch keine Treffen"

### Requirement: Projects in the skeleton of the gathering list
When the device knows that projects exist, the skeleton SHALL show bars for the choice "Order", in German "Ordnen", above the section. When the remembered order is "By project", in German "Nach Projekt", it SHALL also show the line of a project between the heading and the card.

#### Scenario: Order by project
- **WHEN** the device knows that projects exist, remembers "By project" and the gathering list arrives after its skeleton with a current project that has a gathering, at 1280 px and at 390 px
- **THEN** the choice, the heading, the line of the project and the card have the same top edge before and after, within 1 px

#### Scenario: Order by date
- **WHEN** the device knows that projects exist and remembers "By date", in German "Nach Datum", and the skeleton shows
- **THEN** it shows the bars for the choice and no line of a project

### Requirement: Projects remembered by the gathering list
Each answer of the gathering list SHALL set whether the device knows that projects exist, also when none exists any more.

#### Scenario: First project
- **WHEN** the gathering list loads with a project, and the organizer opens it in a new session of the browser and it has no answer after 1 second
- **THEN** the skeleton shows the bars for the choice "Order", in German "Ordnen"

#### Scenario: Last project deleted
- **WHEN** the device knows that projects exist and the gathering list loads without a project
- **THEN** the record of "Remembered shape" of `user-interface` says that no projects exist, and the next skeleton of the list shows no bars for the choice

### Requirement: Form of a gathering while it loads
The page of a new gathering SHALL show "Create gathering", in German "Treffen anlegen", at once and the skeleton of the form below it until the list of projects is there. The page to edit a gathering SHALL be a skeleton as a whole until the gathering, its counts and the list of projects are there. Once they are, the title SHALL stand for real above the skeleton of the form until the form appears.

#### Scenario: Gathering is missing
- **WHEN** an organizer opens the form of a stored gathering and the gathering has no answer after 1 second
- **THEN** the main area shows a skeleton of the title and of the form, without a main heading

#### Scenario: Only the projects are missing
- **WHEN** the gathering and its counts then answer and the list of projects does not
- **THEN** the skeleton of the title and of the form stays

#### Scenario: Only the time zone is missing
- **WHEN** an organizer opens the form of a gathering with times and only the time zone of the instance has no answer after 1 second
- **THEN** the title "Edit {title}", in German "{title} bearbeiten", stands above the skeleton of the form

#### Scenario: List of projects fails after the skeleton
- **WHEN** the skeleton of the form of a new gathering stands and the request for the list of projects then fails, also while the client holds an older list
- **THEN** the page shows "The page is not loading right now", in German "Die Seite lädt gerade nicht", with "Try again", in German "Erneut versuchen", and no form

### Requirement: Skeleton of the form of a gathering
The form of a new and of a stored gathering SHALL share one skeleton, a card with bars for the labels, the fields and the buttons. It SHALL show the group of the projects when the device knows that projects exist. That knowledge is an estimate, and where it is wrong the other fields MAY move.

#### Scenario: Projects known
- **WHEN** the device knows that projects exist and the skeleton of the form shows at 1280 px and at 390 px
- **THEN** the group of the projects stands where the form has it, at the right at 1280 px and above the other fields at 390 px

#### Scenario: Projects unknown
- **WHEN** the device does not know that projects exist and the skeleton of the form shows
- **THEN** it holds no group of the projects, and the label and the field "Title", in German "Titel", have the same top edge once the form of an instance without projects has arrived, within 1 px

### Requirement: Skeleton of the form once the gathering is there
Once the gathering is there, the skeleton of its form SHALL also show the places of the parts that this gathering adds to the form. It SHALL show the group of the projects for a gathering in a project, also when the device does not know that projects exist. It SHALL not show the group for a cancelled gathering in no project.

#### Scenario: Gathering is there
- **WHEN** an organizer opens the form of a gathering with times and a deadline of 7 days, the device knows that projects exist and only the time zone of the instance is missing at 1280 px and at 390 px
- **THEN** the skeleton holds places for the choice of another time zone, the strip of the days and the sentence below the deadline, and every part of the form has the same top edge before and after, within 1 px

#### Scenario: Gathering in a project on a device that knows none
- **WHEN** an organizer opens the form of a gathering with times in a project, the device does not know that projects exist and only the time zone of the instance is missing
- **THEN** the skeleton holds the group of the projects

#### Scenario: Cancelled gathering in no project
- **WHEN** such a gathering is cancelled and lies in no project
- **THEN** the skeleton holds no group of the projects

### Requirement: Time zone as a part of the form of a gathering
The time zone of the instance SHALL be a part of the form of a stored gathering with times, so its fields do not appear later than the others. When it fails, the form SHALL appear without these fields and without a notice at a field, and a save of a gathering with times SHALL be refused with a message and SHALL request it again until it is there. The form of a gathering without times SHALL not wait for it.

#### Scenario: Time zone is missing
- **WHEN** an organizer opens the form of a gathering with times and only the time zone of the instance has no answer after 1 second
- **THEN** the skeleton of the form stands, and the form then appears together with "Start or end in another time zone", in German "Beginn oder Ende in einer anderen Zeitzone"

#### Scenario: Time zone fails
- **WHEN** the request for the time zone fails for such a gathering
- **THEN** the form appears with its times and without that checkbox

#### Scenario: Gathering without times
- **WHEN** an organizer opens the form of a gathering without times and only the time zone has no answer
- **THEN** the form shows without waiting for it
