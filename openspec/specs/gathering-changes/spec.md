# gathering-changes Specification

## Purpose
Tells the members of a gathering by mail when its days, its times or its places change, after the organizer agreed to the mail, so that no member keeps an outdated day or place.

## Requirements

### Requirement: Changes that count
A save of a gathering SHALL count as a change of its schedule when it changes the first day, the last day, the start time, the end time, a time zone or the places, or when it sets or clears a mark that the days or the places are not fixed yet. A save that changes only the title, the description or the deadline SHALL not count. A save of a cancelled gathering SHALL not count.

#### Scenario: New place
- **WHEN** an organizer saves the gathering "Probenwochenende" with the place "Jugendherberge Musterstadt" in place of "Gemeindehaus Musterstadt"
- **THEN** the save counts as a change of the schedule

#### Scenario: New time zone
- **WHEN** an organizer saves a gathering with the same days and times and another time zone of the start
- **THEN** the save counts as a change of the schedule

#### Scenario: New title, description and deadline
- **WHEN** an organizer saves a gathering with a new title, a new description and a new number of days of the deadline, and the same days, times and places
- **THEN** the save does not count, Adunata stores it without a question and no member gets a mail

#### Scenario: Cancelled gathering
- **WHEN** an organizer saves a cancelled gathering with a new place
- **THEN** Adunata stores the save without a question and no member gets a mail

#### Scenario: Mark cleared
- **WHEN** an organizer clears the mark of the places of a gathering with three members who would get the change mail and sends no decision
- **THEN** the save counts as a change of the schedule and the answer has status 409 with `count` 3

#### Scenario: Mark set later
- **WHEN** an organizer marks the days of a gathering that members know and keeps the days
- **THEN** the save counts as a change of the schedule

#### Scenario: Mark on a gathering nobody knows
- **WHEN** an organizer sets or clears a mark of a gathering without a notified or named member
- **THEN** Adunata stores the save without a question

### Requirement: State a member heard last
For each member Adunata SHALL know the days, the times, the time zones, the places and both marks of a gathering that the member heard last. A member hears the state of a gathering through each mail about it to that member: an invitation mail, a reminder, a mail of a project that names the gathering and a change mail. A mail SHALL count once it is queued, whether or not its delivery succeeds. A change that no mail carried SHALL leave the state the member heard last as it was.

#### Scenario: Change without a mail, then a change with a mail
- **WHEN** Anna was invited to a gathering on 12 March, an organizer moves it to 19 March and saves without a mail, and later moves it to 20 March and saves with a mail
- **THEN** the change mail to Anna names 12 March as the earlier day and never names 19 March

#### Scenario: Reminder after a change without a mail
- **WHEN** an organizer moves a gathering without a mail, then reminds the pending member Ben, and later changes only the place and saves with a mail
- **THEN** the change mail to Ben names the earlier place and no earlier day

#### Scenario: Mark set and cleared again
- **WHEN** an organizer marks the days of a gathering that Anna knows without a mark, saves with a mail and clears the mark two minutes later
- **THEN** the second save raises no question and Anna gets no change mail

### Requirement: Member who comes back after a change
A member who declined or was taken out when a gathering changed and who may get the change mail again later SHALL count as a member who heard the state before that change last.

#### Scenario: Decline taken back
- **WHEN** Ben declined a gathering on 12 March, an organizer moves it to 19 March with a mail and enters an acceptance of Ben two minutes later
- **THEN** Ben gets the change mail with 12 March as the earlier day

### Requirement: Member whose link became a link to a project
A member who stood at a gathering with a notified invitation and became an asked member when the gathering joined a project SHALL get the change mail without a button while the old link still opens the project.

#### Scenario: Join and new day in one save
- **WHEN** a save lets a gathering join a project, the pending member Ben becomes asked in the project and the same save moves the first day
- **THEN** the number of members in the question counts Ben, and his change mail holds no button

### Requirement: Members who get the change mail
The change mail SHALL go, once per member, to every member with a notified invitation at the gathering and to every member to whom a mail of a project named the gathering, also an inactive one. A member whose invitation is not notified SHALL get it only when a mail of a project named the gathering to that member.

#### Scenario: Who gets the mail
- **WHEN** an organizer moves a gathering at which Anna accepted, Ben declined, Clara has an invitation that is not notified and Eva was deactivated after her invitation mail, and to which a mail of a project named David, who has no invitation there
- **THEN** the change mail goes to Anna, David and Eva and to neither Ben nor Clara

#### Scenario: Named member with an invitation that is not notified
- **WHEN** a mail of a project named the gathering to Clara, her invitation there is not notified and not taken out, and an organizer moves the gathering
- **THEN** Clara gets the change mail without a button

### Requirement: Members who get no change mail
The change mail SHALL go to no member who declined the gathering, with an invitation or as an asked member of a project, to no member who is taken out there and to no member who heard the current state last. A decline of an asked member SHALL count as long as Adunata stores it, so "Stop asking" ends it, and an answer to an invitation SHALL come before it.

#### Scenario: Member taken out
- **WHEN** an organizer moves a gathering at which Mia is taken out, whether by hand or by leaving a line-up
- **THEN** Mia gets no change mail

#### Scenario: Asked member who declined the gathering
- **WHEN** a mail of a project named the gathering to David, he declined that gathering through the link to the project, and an organizer moves the gathering
- **THEN** David gets no change mail

#### Scenario: Later invitation shows the gathering as it is
- **WHEN** an organizer moves a gathering and then notifies Clara, whose invitation was not notified and whom no mail of a project named the gathering to
- **THEN** Clara gets the invitation mail with the new days and no change mail

### Requirement: Question before the save
When a save counts as a change of the schedule, carries no decision about the mail and at least one member would get the change mail, `PUT /api/gatherings/{id}` SHALL store nothing and answer with status 409. The body SHALL hold the number of these members as `count` and, as `replaces`, whether a change mail about an earlier change of the gathering still waits for at least one member. A change after which the gathering has ended SHALL raise no question.

#### Scenario: Save without a decision
- **WHEN** an organizer sends a new first day for a gathering with three members who would get the change mail and the body holds no `notifyMembers`
- **THEN** the answer has status 409 with `count` 3 and `replaces` false, and the gathering keeps its first day

#### Scenario: Nobody to tell
- **WHEN** an organizer sends a new first day for a gathering whose only invited member declined
- **THEN** Adunata stores the save and answers with status 200

#### Scenario: Earlier state restored
- **WHEN** an organizer moved a gathering from 12 March to 19 March with a mail that still waits, and now sends 12 March again without `notifyMembers`
- **THEN** Adunata stores the save and answers with status 200, because every member heard 12 March last

#### Scenario: Reminder told everybody
- **WHEN** an organizer moves a gathering with a mail, a reminder then tells the only invited member, and the organizer moves the gathering again
- **THEN** the answer has status 409 with `replaces` false

#### Scenario: Save that ends the gathering
- **WHEN** an organizer moves the last day of a running gathering to yesterday
- **THEN** Adunata stores the save and answers with status 200, and no member gets a mail

#### Scenario: Refusal of the values comes first
- **WHEN** a save without `notifyMembers` changes the first day and holds a title that is too long
- **THEN** the answer has status 422 with the error at the title

### Requirement: Decision about the mail
The body of `PUT /api/gatherings/{id}` SHALL take the optional field `notifyMembers`. With `true` Adunata SHALL store the save and plan the change mail. With `false` it SHALL store the save and plan no new mail. A save that does not count SHALL plan a mail with `true` only for members who have yet to hear an earlier change, so a repeated save after a lost answer keeps its decision.

#### Scenario: Save and send
- **WHEN** an organizer sends a new first day with `notifyMembers` true
- **THEN** the answer has status 200, the gathering has the new first day and the outbox holds no change mail yet

#### Scenario: Save without a mail
- **WHEN** an organizer sends a new first day with `notifyMembers` false and no change mail waits
- **THEN** the answer has status 200 and no member gets a mail about this change

#### Scenario: Decision without a change
- **WHEN** an organizer sends only a new title with `notifyMembers` true
- **THEN** Adunata stores the title and no member gets a mail

### Requirement: Decision that counts on a waiting mail
The body SHALL take the optional field `replacesWaitingMail` with the value of `replaces` that the organizer saw. When it is true, `notifyMembers` is false and no change mail waits any more, the save SHALL store nothing and answer with status 409 again.

#### Scenario: Waiting mail leaves while the dialog is open
- **WHEN** the dialog said that a waiting mail goes out with the new state, that mail leaves and the organizer then chooses "Save without a new mail"
- **THEN** the answer has status 409 with `replaces` false, and the dialog says "The waiting mail went out meanwhile. Choose again.", in German "Die wartende Mail ist inzwischen verschickt. Wähle noch einmal.", with the texts for a save without a waiting mail

### Requirement: Question after the join check
A save that joins a project for a gathering with invited members SHALL be checked against the outcome of the join before the question about the mail. A refusal with `changed` SHALL come first.

#### Scenario: Join and new day in one save
- **WHEN** an organizer ticks a project and moves the first day of a gathering with invited members, and saves from the step "Check the change" with a confirmation that matches
- **THEN** the answer has status 409 with the number of members who would get the change mail

#### Scenario: Outcome changed
- **WHEN** the confirmation of such a save no longer matches the outcome
- **THEN** the answer has status 422 with the code `changed` at the field `projectIds`

### Requirement: Dialog about the change mail
When a save of the form of a gathering is answered with status 409, the form SHALL open a dialog with the title "Send a mail about the change?", in German "Mail zur Änderung senden?". The dialog SHALL follow the dialog that asks about new links after a change of a mail address: three buttons of full width below each other in the same order at every width, no close button and the focus on the first button when it opens.

#### Scenario: Dialog opens
- **WHEN** an organizer moves the first day of a gathering with three members to tell and chooses "Save"
- **THEN** the dialog "Send a mail about the change?" opens with the focus on its first button, and the gathering is not saved yet

#### Scenario: Dialog from the step
- **WHEN** an organizer saves from the step "Check the change" and the server answers with status 409
- **THEN** the dialog opens above the step, and the step stays as it is

### Requirement: Text of the dialog
The dialog SHALL say when the mail leaves and how many members get it, and SHALL promise no delivery: "The mail goes to 3 members in 5 minutes.", in German "Die Mail wird in 5 Minuten an 3 Mitglieder verschickt.". For one member it SHALL read "The mail goes to one member in 5 minutes.", in German "Die Mail wird in 5 Minuten an ein Mitglied verschickt.". "Old link in the text of the dialog" gives the end of the text.

#### Scenario: Three members
- **WHEN** the dialog opens for a save with `count` 3
- **THEN** its text reads "The mail goes to 3 members in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then."

#### Scenario: One member
- **WHEN** the dialog opens for a save with `count` 1
- **THEN** its text reads "The mail goes to one member in 5 minutes. Whoever gets a new link with the mail can no longer use the old one then."

### Requirement: Old link in the text of the dialog
The text of the dialog SHALL end with "Whoever gets a new link with the mail can no longer use the old one then.", in German "Wer mit der Mail einen neuen Link bekommt, kann den alten dann nicht mehr nutzen.".

#### Scenario: Text about the old link

- **WHEN** the dialog opens for a save with `count` 3
- **THEN** its text ends with "Whoever gets a new link with the mail can no longer use the old one then."

### Requirement: Buttons of the dialog
The buttons SHALL be, in this order, "Save and send mail", in German "Speichern und Mail senden", as the main button, "Save without sending", in German "Speichern ohne zu senden", and "Cancel", in German "Abbrechen". The first SHALL repeat the save with `notifyMembers` true and the second with `notifyMembers` false. "Cancel" SHALL close the dialog, save nothing and keep every value of the form.

#### Scenario: Save and send
- **WHEN** an organizer chooses "Save and send mail"
- **THEN** the form sends the same values with `notifyMembers` true and, after status 200, goes where a save of the form goes

#### Scenario: Save without sending
- **WHEN** an organizer chooses "Save without sending"
- **THEN** the form sends the same values with `notifyMembers` false

#### Scenario: Cancel
- **WHEN** an organizer moves the first day, chooses "Save" and then "Cancel" in the dialog
- **THEN** the dialog closes, the form still shows the new first day, the focus is on "Save" and the gathering keeps its old first day

#### Scenario: Cancel above the step
- **WHEN** the dialog opened above the step "Check the change" and an organizer chooses "Cancel"
- **THEN** the dialog closes, the step stays open and the focus is on "Save and add to the project"

### Requirement: Dialog while a change mail waits
When the answer holds `replaces` true, the text of the dialog SHALL also say "It replaces the waiting mail about an earlier change.", in German "Sie ersetzt die wartende Mail zu einer früheren Änderung.", and "Without a new mail, the waiting one goes out with the new state.", in German "Ohne neue Mail wird die wartende mit dem neuen Stand verschickt.". The second button SHALL then read "Save without a new mail", in German "Speichern ohne neue Mail".

#### Scenario: Second change within the waiting time
- **WHEN** an organizer saved a new first day with a mail one minute ago and now saves another first day
- **THEN** the dialog holds both sentences about the waiting mail and its second button reads "Save without a new mail"

### Requirement: Dialog during the save and after a failure
While a save from the dialog runs, the pressed button SHALL show the running action, the other two SHALL be disabled, and Escape and a click outside SHALL leave it open. A save that fails for a reason other than a refusal of the values SHALL keep the dialog open and show the failure in a region with `role="alert"` above the buttons. A refusal of the values SHALL close the dialog and show the errors in the form or in the step.

#### Scenario: Save runs
- **WHEN** an organizer chooses "Save and send mail" and the server has not answered yet
- **THEN** the pressed button takes no second press, the other two are disabled and Escape leaves the dialog open

#### Scenario: Server fails
- **WHEN** the save from the dialog is answered with status 500
- **THEN** the dialog stays open and shows the failure in its region with `role="alert"`

#### Scenario: Values refused meanwhile
- **WHEN** the save from the dialog is answered with status 422 for the first day
- **THEN** the dialog closes, the form shows the error at the first day and the focus is on that field

### Requirement: Waiting time of the change mail
Adunata SHALL send the change mails of a gathering 5 minutes after the newest save that counts as a change of its schedule and that carried a decision. The number SHALL be fixed and no setting. Until then the outbox SHALL hold no change mail of that gathering. Adunata SHALL then compose each mail from the gathering, the members and their answers as they are at that moment.

#### Scenario: Mail after five minutes
- **WHEN** an organizer saves a new first day with a mail and 5 minutes pass
- **THEN** the outbox holds one change mail for each member to tell

#### Scenario: Member declines within the waiting time
- **WHEN** an organizer saves a new first day with a mail and Anna declines through her link two minutes later
- **THEN** Anna gets no change mail

### Requirement: Further change within the waiting time
A further save that counts as a change of the schedule SHALL start the 5 minutes again while change mails of the gathering wait, whatever its decision. A save that leaves no member to tell SHALL end the wait. One mail per member SHALL then go out, and it SHALL show the newest state. A save with `notifyMembers` false SHALL not stop the waiting mails and SHALL add no member to them.

#### Scenario: Mistyped day
- **WHEN** an organizer moves a gathering from 12 March to 19 March with a mail and two minutes later to 20 March with a mail
- **THEN** each member gets exactly one change mail, 5 minutes after the second save, with 20 March as the new day and 12 March as the earlier day

#### Scenario: Further save without a new mail
- **WHEN** an organizer moves a gathering to 19 March with a mail and two minutes later to 20 March with `notifyMembers` false
- **THEN** each member still gets one change mail, and it names 20 March

#### Scenario: Reminder to one member, then a save without a new mail
- **WHEN** an organizer moves a gathering of Anna and Ben with a mail, a reminder tells Ben the new day, and the organizer then changes the place with `notifyMembers` false
- **THEN** Anna gets one change mail with the new day and the new place, and Ben gets none

#### Scenario: State of one member restored for a while
- **WHEN** Anna heard the place A and Ben the place Z, an organizer saves the place B with a mail, then A and then C without a mail, all within 5 minutes
- **THEN** Anna and Ben each get one change mail with the place C, and Anna's names A as the earlier place

### Requirement: No mail for a restored state
When the gathering has the state again that a member heard last at the moment the change mails are composed, that member SHALL get no change mail.

#### Scenario: Change taken back
- **WHEN** an organizer moves a gathering from 12 March to 19 March with a mail and two minutes later back to 12 March
- **THEN** no member gets a change mail

### Requirement: No change mail for a cancelled or ended gathering
A gathering that is cancelled or has ended when its change mails are due SHALL get none.

#### Scenario: Cancelled within the waiting time
- **WHEN** an organizer saves a new first day with a mail and cancels the gathering two minutes later
- **THEN** the members get the cancellation mail and no change mail

### Requirement: State of the mail while a change mail waits
While a change mail of a gathering waits for a member with an invitation, the page of that invitation SHALL show the state of the mail as "mail waits", in German "Mail wartet", as it does for a mail that waits in the outbox. A newest mail that failed for good SHALL keep its state until the change mail is queued.

#### Scenario: Failed mail before the change
- **WHEN** the invitation mail to Anna failed for good and an organizer then saves a new first day with a mail
- **THEN** the overview still shows the failed mail

#### Scenario: Within the waiting time
- **WHEN** an organizer saves a new first day with a mail and opens the page of Anna's invitation one minute later
- **THEN** the page shows "mail waits"

### Requirement: Frame and known parts of the change mail
The change mail SHALL use the frame, the head, the greeting, the sentence about the personal link and the footer of the invitation mail, in a plain text part and an HTML part with the same content. The head SHALL show the gathering as it is now, with the place line, the day strip, the full form of start and end and the project line as the other mails about a gathering write them. The mail SHALL not show the description of the gathering.

#### Scenario: Head of the mail
- **WHEN** Adunata composes the change mail for a gathering that now runs from Friday 19 March 2027, 17:00, to Sunday 21 March 2027, 13:00, at "Jugendherberge Musterstadt" and "Stadtkirche Musterstadt"
- **THEN** the head holds the place line with both places, the day strip with 19, 20 and 21 and the line "Friday, March 19, 17:00 to Sunday, March 21, 2027, 13:00", as the invitation mail would write them

#### Scenario: Gathering in a project
- **WHEN** the gathering lies in the project "Weihnachtsoratorium 2027"
- **THEN** the head holds "Part of Weihnachtsoratorium 2027" where the invitation mail holds it

#### Scenario: No description
- **WHEN** the gathering has a description
- **THEN** neither part of the change mail holds it

### Requirement: Subject and title of the change mail
The subject SHALL be "Changed: <title>, <span>", in German "Geändert: <title>, <span>", with the span as it is now. The title in the head SHALL be "Changed: <title>", in German "Geändert: <title>".

#### Scenario: Subject and title
- **WHEN** Adunata composes the change mail for "Probenwochenende"
- **THEN** the subject is "Changed: Probenwochenende, <span>" with the span of the gathering as it is now, and the title in the head is "Changed: Probenwochenende"

### Requirement: Preheader of the change mail
The preheader SHALL name the changed parts. For a change of the places alone it SHALL name the new places, with "New places:", in German "Neue Orte:", for more than one, or say that the place changed when the gathering has no place now or when only the mark of the places changed. Marked places SHALL read with "probably" after the colon.

#### Scenario: Only the place changed
- **WHEN** only the place of "Probenwochenende" changed, to "Jugendherberge Musterstadt"
- **THEN** the preheader is "New place: Jugendherberge Musterstadt.", in German "Neuer Ort: Jugendherberge Musterstadt."

#### Scenario: Only the date changed
- **WHEN** only the days or the times changed
- **THEN** the preheader is "Date changed.", in German "Termin geändert."

#### Scenario: Days and places changed
- **WHEN** the days and the places changed
- **THEN** the preheader is "Date and place changed.", in German "Termin und Ort geändert."

#### Scenario: Place removed
- **WHEN** only the places changed and the gathering has no place now
- **THEN** the preheader is "Place changed.", in German "Ort geändert."

#### Scenario: New place that is not fixed
- **WHEN** only the places changed, to "Hannover" and "Celle", which are marked
- **THEN** the preheader is "New places: probably Hannover and Celle.", in German "Neue Orte: voraussichtlich Hannover und Celle."

#### Scenario: Only the mark of the places changed
- **WHEN** the mark of the places was cleared and the place stays "Harz"
- **THEN** the preheader is "Place changed.", in German "Ort geändert."

### Requirement: Sentence about what changed
After the greeting the change mail SHALL name the parts that changed in one sentence. The date covers the days, the times, the time zones and the mark of the days, and the place covers the places and their mark: "the date has changed.", in German "der Termin hat sich geändert.", "the place has changed.", in German "der Ort hat sich geändert.", or "date and place have changed.", in German "Termin und Ort haben sich geändert.".

#### Scenario: Only a time changed
- **WHEN** only the end time changed
- **THEN** the sentence reads "the date has changed."

#### Scenario: Both parts changed
- **WHEN** the first day and the places changed
- **THEN** the sentence reads "date and place have changed."

#### Scenario: Only a mark changed
- **WHEN** only the mark of the days changed
- **THEN** the sentence reads "the date has changed.", in German "der Termin hat sich geändert."

### Requirement: Earlier values in the change mail
Directly below that sentence the mail SHALL hold one line for each changed part with the value the member heard last: "Previously: <value>", in German "Bisher: <value>". The earlier date SHALL be written as the full form of start and end writes it in the head, and the earlier places as the place line joins them, without month and year. The new values SHALL stand only in the head.

#### Scenario: Date and place
- **WHEN** a gathering moved from Friday 12 March 2027, 18:00, to Sunday 14 March 2027, 13:00, at "Gemeindehaus Musterstadt" to other days and places
- **THEN** the mail holds "Previously: Friday, March 12, 18:00 to Sunday, March 14, 2027, 13:00" and "Previously: Gemeindehaus Musterstadt"

#### Scenario: Only the place
- **WHEN** only the place changed
- **THEN** the mail holds one line with "Previously", the one of the place

#### Scenario: Gathering without times
- **WHEN** a gathering without times moved from 12 to 14 March 2027 to 19 to 21 March 2027
- **THEN** the line with "Previously" writes the earlier days as the head writes days without times

### Requirement: Marked and missing earlier values in the change mail
In a line with "Previously" a value that was marked when the member heard it SHALL read with "probably" before it, also when only the mark changed. An earlier state without a place SHALL read "Previously: Place to follow", in German "Bisher: Ort folgt".

#### Scenario: First place
- **WHEN** a gathering without a place gets the place "Gemeindehaus Musterstadt"
- **THEN** the mail holds "Previously: Place to follow"

#### Scenario: Mark of the days cleared
- **WHEN** a gathering without times from 12 to 14 March 2027 loses the mark of its days and keeps them
- **THEN** the mail holds "Previously: probably Friday, March 12 to Sunday, March 14, 2027", in German "Bisher: voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027", and its head and its subject name the days without "probably"

#### Scenario: Mark of the places set
- **WHEN** the place "Harz" of a gathering in March 2027 gets the mark
- **THEN** the mail holds "Previously: Harz", in German "Bisher: Harz", and its place line reads "March 2027, probably Harz", in German "März 2027, voraussichtlich Harz"

### Requirement: Look of the new parts of the change mail
The new parts SHALL use only colours, sizes and weights that the mails about a gathering have. The day strip SHALL keep its solid edge. Each line with "Previously" SHALL be a paragraph of its own in the muted small text of the full date in the head. No value SHALL be struck through. The line of the deadline and the sentences about arrival and departure SHALL be body text in paragraphs of their own.

#### Scenario: Earlier value
- **WHEN** Adunata composes the HTML part of a change mail
- **THEN** each line with "Previously" has the muted small style of the full date, the day strip has the style of the invitation mail and no text is struck through

### Requirement: Part about the answer in the change mail
After the earlier values the mail SHALL speak about the answer of the member in this order: the answer, the last day to answer, the arrival or departure that no longer fits, the button. A member who accepted or answered "maybe" SHALL read that the answer stays and that the member can change it. A member who has not answered SHALL read that no answer arrived and the request to answer.

#### Scenario: Member who accepted
- **WHEN** Adunata composes the change mail for Anna, who accepted, before the last day to answer
- **THEN** the mail holds "Your response stays. If it no longer fits, change it.", in German "Deine Antwort bleibt bestehen. Passt sie nicht mehr, ändere sie.", and the button "Change response", in German "Antwort ändern"

#### Scenario: Member who has not answered
- **WHEN** Adunata composes the change mail for Ben, who has not answered, before the last day to answer
- **THEN** the mail holds "We have no answer from you yet. Tell us whether and when you come.", in German "Von dir ist noch keine Antwort eingegangen. Sag uns, ob und wann du kommst.", and the button "Answer now", in German "Jetzt antworten"

#### Scenario: Order of the part
- **WHEN** the first day moved, the deadline has not passed and Anna's stored departure no longer fits
- **THEN** her mail holds the sentence about the answer, then the line of the new deadline, then the sentence about the departure, then the button

### Requirement: New last day to answer in the change mail
A mail with a button SHALL hold a line of its own after the sentence about the answer when the first day moved since the member heard it last and the deadline has not passed: "New deadline for responses: by the end of <day>.", in German "Neue Frist für Antworten: bis einschließlich <day>.". A member who answered SHALL read it too. A mail for a gathering whose first day did not move SHALL hold none, even when the number of days of the deadline changed.

#### Scenario: First day moved
- **WHEN** a gathering with a deadline of 7 days moved from 12 March to 19 March 2027
- **THEN** the mail to a member who accepted and the mail to a member who has not answered each hold "New deadline for responses: by the end of March 12, 2027."

#### Scenario: Only the place changed
- **WHEN** only the place of a gathering with a deadline changed and the deadline has not passed
- **THEN** the mail holds no line about the deadline

### Requirement: Passed deadline in the change mail
When the last day to answer has passed, a mail with a button SHALL not ask the member to change or to give an answer. A member with an answer SHALL read only that the answer stays, and a member without one only that no answer arrived. A paragraph SHALL follow that names the day the deadline passed, says that the member can still decline and points to the people who plan the gathering. It SHALL call the deadline new when the first day moved. The button SHALL keep its label.

#### Scenario: Only the place changed after the deadline
- **WHEN** the last day to answer, 5 March 2027, has passed, only the place changed and Anna accepted
- **THEN** her mail holds "Your response stays.", in German "Deine Antwort bleibt bestehen.", then "The deadline for responses passed on March 5, 2027. You can still decline. If you want to change something else, speak with the people who plan the gathering.", in German "Die Frist für Antworten ist am 5. März 2027 abgelaufen. Absagen kannst du weiterhin. Möchtest du etwas anderes ändern, sprich mit den Leuten, die das Treffen planen.", and her button still opens her response

#### Scenario: Moved first day and no answer
- **WHEN** the first day moved, the new last day to answer, 5 March 2027, has passed and Ben has not answered
- **THEN** his mail holds "We have no answer from you yet.", in German "Von dir ist noch keine Antwort eingegangen.", then "The new deadline for responses passed on March 5, 2027. You can still decline. If you want to come, speak with the people who plan the gathering.", in German "Die neue Frist für Antworten ist am 5. März 2027 abgelaufen. Absagen kannst du weiterhin. Möchtest du kommen, sprich mit den Leuten, die das Treffen planen.", and the button "Answer now"

### Requirement: Arrival or departure that no longer fits
A member whose stored arrival lies before the first day or whose stored departure lies after the last day SHALL read one sentence for each. In a mail with a button the request to check it SHALL follow while the deadline has not passed, and as "Please check both.", in German "Bitte prüfe beide.", after two sentences. The paragraph SHALL stand directly above the button. No other member SHALL read it.

#### Scenario: Gathering ends a day earlier
- **WHEN** a gathering now ends on 13 March and Anna's stored departure is 14 March
- **THEN** her mail holds "Your departure lies after the new end. Please check it.", in German "Deine Abreise liegt nach dem neuen Ende. Bitte prüfe sie.", directly above the button, and the mail to a member who comes the whole time holds no such sentence

#### Scenario: Gathering starts a day later
- **WHEN** a gathering now starts on 13 March and Anna's stored arrival is 12 March
- **THEN** her mail holds "Your arrival lies before the new start. Please check it.", in German "Deine Anreise liegt vor dem neuen Beginn. Bitte prüfe sie."

### Requirement: Arrival or departure outside unchanged days
When the first or the last day did not change since the member heard it last, the sentence SHALL not call it new: "Your arrival lies before the start of the gathering.", in German "Deine Anreise liegt vor dem Beginn des Treffens.", and "Your departure lies after the end of the gathering.", in German "Deine Abreise liegt nach dem Ende des Treffens.".

#### Scenario: Only the place changed
- **WHEN** only the place changed and Anna's stored departure lies after the last day
- **THEN** her mail holds "Your departure lies after the end of the gathering. Please check it."

### Requirement: Link in the change mail
A change mail with a button SHALL carry a new personal link to the response of the member. Adunata SHALL store the new secret in place of the old one when it composes the mail and not when the gathering is saved, so the old link works during the waiting time. The sentence about the personal link SHALL follow the button.

#### Scenario: Old link within the waiting time
- **WHEN** an organizer saves a new first day with a mail and Anna opens her old link two minutes later
- **THEN** the link opens her response with the new first day

#### Scenario: Old link after the mail
- **WHEN** the change mail to Anna was composed
- **THEN** her old link opens the page of an invalid link and the link of the change mail opens her response

### Requirement: Change mail without a button
The change mail SHALL carry no button, no personal link and no sentence about the link for a member without an invitation at the gathering, for a member whose invitation is not notified, for an inactive member, for a member whose link is revoked and for every member once the gathering has begun. It SHALL create no link, and a revoked link SHALL stay revoked. A sentence about an arrival or departure that no longer fits SHALL then stand without "Please check it.".

#### Scenario: Revoked link
- **WHEN** Adunata composes the change mail for a member whose link an organizer revoked
- **THEN** the mail holds no button and the link stays revoked

#### Scenario: Member without an invitation
- **WHEN** Adunata composes the change mail for David, to whom only a mail of a project named the gathering
- **THEN** the mail holds no button and Adunata stores no link for him at the gathering

### Requirement: Texts of a change mail without a button
A member with an answer and without a button SHALL read that the answer stays and whom to speak to when the member can no longer come. Once the gathering has begun, such a member SHALL also read that it has begun and that the answer can no longer be changed. A member without an answer and without a button SHALL read only whom to speak to with questions.

#### Scenario: Inactive member who accepted
- **WHEN** Adunata composes the change mail for Eva, who accepted and was deactivated since, before the gathering begins
- **THEN** her mail holds "Your response stays. If you can no longer come, speak with the people who plan the gathering.", in German "Deine Antwort bleibt bestehen. Kannst du nicht mehr kommen, sprich mit den Leuten, die das Treffen planen.", and no button

#### Scenario: Gathering has begun
- **WHEN** the place of the second day changes after the gathering began and Anna accepted
- **THEN** her mail holds "The gathering has begun. Your response stays and can no longer be changed. If you can no longer come, speak with the people who plan the gathering.", in German "Das Treffen hat begonnen. Deine Antwort bleibt bestehen und lässt sich nicht mehr ändern. Kannst du nicht mehr kommen, sprich mit den Leuten, die das Treffen planen.", and no button

#### Scenario: Member without an invitation and without an answer
- **WHEN** Adunata composes the change mail for David, who has no invitation at the gathering
- **THEN** the mail holds "If you have questions, speak with the people who plan the gathering.", in German "Hast du Fragen, sprich mit den Leuten, die das Treffen planen.", and no sentence about an answer

### Requirement: Calendar file with the change mail
The change mail SHALL carry the calendar file of the gathering as the attachment `gathering.ics`, built the same way as the file of the response page and showing the gathering as it is when the mail is composed.

#### Scenario: File of a gathering that was changed twice
- **WHEN** Adunata composes the change mail for a gathering that was saved twice since its creation
- **THEN** the mail carries a calendar file with the `UID` of the gathering, `SEQUENCE:2` and `STATUS:CONFIRMED`

### Requirement: Sentence about the calendar file in the change mail
After the part about the answer the mail SHALL hold the sentence about the calendar file of the invitation mail. A member who has not answered and has a button SHALL read it with "That does not answer the invitation yet.", and every other member without it. In a mail without a button the sentence SHALL follow the text without a rule, as in the cancellation mail.

#### Scenario: Member who has not answered
- **WHEN** Adunata composes the change mail with a button for a member who has not answered
- **THEN** the mail holds "The attached file adds the gathering to your calendar. That does not answer the invitation yet."

#### Scenario: Member who accepted
- **WHEN** Adunata composes the change mail for a member who accepted
- **THEN** the mail holds "The attached file adds the gathering to your calendar." and not "That does not answer the invitation yet."

### Requirement: Change mail and other mail about the invitation
A change mail with a button SHALL carry the reference of the invitation. When Adunata queues a change mail to a member with a notified invitation, it SHALL delete every mail to that member about the same invitation that still waits in the outbox, in the same transaction. A change mail without a button SHALL carry no reference, so it never counts as a mail that carried the personal link.

#### Scenario: Reminder waits during an outage
- **WHEN** a reminder to Ben waits in the outbox while the mail server is down and the change mail to Ben is composed
- **THEN** the outbox holds the change mail to Ben and no longer his reminder

#### Scenario: New address after a mail without a button
- **WHEN** the invitation mail reached the old address of the inactive member Eva, her change mail without a button waits and an organizer changes her mail address
- **THEN** her link counts among the links that stop

#### Scenario: Reminder within the waiting time
- **WHEN** an organizer saves a new first day with a mail and reminds the pending member Ben one minute later
- **THEN** Ben gets the reminder with the new first day and no change mail, because the reminder told him the current state
