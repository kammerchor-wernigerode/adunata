# Spec Delta

## MODIFIED Requirements

### Requirement: Unexpected failure of saving a project
A save that fails for a reason that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives, as an error alert in the alert region, and every value SHALL stay.

#### Scenario: Unexpected failure
- **WHEN** the server answers a save with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and both fields keep their values

### Requirement: Failed deletion of a project
A failed deletion of a project SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, and the project SHALL stay.

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "This did not work. If it happens again, tell the operator the error {id}.", and the form stays behind it

### Requirement: Failed save of the line-up
A failed save of the line-up SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays, and ticking another row hides the error

### Requirement: Failed save on a card
A failed save that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives in a region of the card with `role="alert"` that exists before the alert, and every entered value SHALL stay.

#### Scenario: Server fails
- **WHEN** the server answers the save of a card with status 500
- **THEN** the card shows "This did not work. If it happens again, tell the operator the error {id}." in its alert region and keeps every entered value

### Requirement: Cards save on their own
Each card SHALL save on its own with its own "Save response". Several cards SHALL be open at once. A card SHALL keep its entries when another card saves.

#### Scenario: Two open cards
- **WHEN** a member chooses Yes and enters a comment on the first card and then saves No on the second
- **THEN** the first card still shows Yes and the comment and nothing of it is saved

#### Scenario: Reload fails after a save
- **WHEN** a member enters a comment on the first card, saves the second and the page then fails to load again
- **THEN** every card stays with the comment on the first card and a warning above the first section says "The server did not answer. You see the last state." with "Try again"

#### Scenario: Warning below an open card
- **WHEN** that warning stands and the form of the first card is open
- **THEN** the same text stands below "Save response" of that card as an `Alert` of the kind warning without a button and without a live role

### Requirement: Failed send of the invitation to a project
When sending the invitation to a project fails, the step "Check" SHALL stay with every tick and show the text that "Text of a failed action" of `user-interface` gives as an error alert in the region of the step. Without a usable answer, as "Request without a usable answer" of `user-interface` describes it, it SHALL show "The invitations were not sent. Try again." instead.

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 500
- **THEN** the step "Check" stays with every tick and shows "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: No gathering takes responses any more
- **WHEN** the server answers the invitation with status 422 and the code `noOpenGathering`
- **THEN** the step "Check" stays with every tick and shows "No gathering of this project takes responses at the moment.", in German "Zurzeit nimmt kein Treffen dieses Projekts Antworten an."

### Requirement: Error of the section "Asked" on the page of a project
When the asked members cannot load once the line-up and the sections have loaded, the page SHALL show the section "Asked" with the heading `h2` "Asked", in German "Angefragt", without a count and without a trigger, and below it `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" shows its error. While the line-up or the sections have no data, the section "Asked" SHALL show nothing.

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section "Asked" first shows the heading "Asked" and below it "The server did not answer. Try again in a moment." with the button "Try again", and then the trigger "Asked (1)" and the name "Mia Zander"

#### Scenario: Nothing while the sections load
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and the sections have not answered yet
- **THEN** the page shows no heading "Asked" and no "The server did not answer. Try again in a moment."

### Requirement: Error of the sections "Asked" and "Line-up" together on the page of a project
When the asked members cannot load while the section "Line-up" shows its error, because the line-up or the sections cannot load, the page SHALL show one alert with one "Try again" in the section "Line-up", SHALL leave the section "Asked" out, and "Try again" SHALL load the failed lists and the asked members again. The page SHALL never show two alerts for one failed load, not even for a moment.

#### Scenario: Asked members and line-up fail to load
- **WHEN** the server answers the list of asked members and the line-up with status 500 and then, after "Try again", with one asked member and an empty line-up
- **THEN** the page first shows exactly one "The server did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked", and then the empty line-up and the open trigger "Asked (1)"

#### Scenario: Asked members and sections fail to load
- **WHEN** the line-up loads and the server answers the list of asked members and the sections with status 500
- **THEN** the page shows exactly one "The server did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked"

#### Scenario: Sections fail after the asked members
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and only then answers the sections with status 500
- **THEN** at no moment does the page show more than one "The server did not answer. Try again in a moment.", and in the end the one alert stands in the section "Line-up"

#### Scenario: "Try again" after the asked members and the sections failed
- **WHEN** the line-up loads empty, the server answers the list of asked members and the sections with status 500 and then, after "Try again" in the section "Line-up", with one asked member and the sections
- **THEN** the page shows the section "Line-up" without an alert and the open trigger "Asked (1)"

### Requirement: Reading the member again after "Add to the line-up"
After the action "Add to the line-up" the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Only after a status 404 it SHALL not read again, because the page would then close before anyone reads the reason.

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "This did not work. If it happens again, tell the operator the error {id}." in the region with `role="alert"` of the section "Line-up", together with "in the line-up" below the heading and the view of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "The server did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

### Requirement: Failure text after "Add to the line-up"
The text of a failure of the action "Add to the line-up" SHALL show once the read of the member after the action has ended. It SHALL stay in the section "Line-up" also when the page then shows the view of a member of the line-up. It SHALL go when a question of that section opens.

#### Scenario: Answer to the save is lost
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, its answer does not arrive and the next read returns Mia in the line-up
- **THEN** the page shows "The server did not answer. Try again in a moment." together with the view of a member of the line-up, without a reload

### Requirement: Failed "Stop asking"
A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay asked. A member who left the project meanwhile follows "Reading the member again after a failed "Stop asking"", and one who joined the line-up meanwhile follows "Member who joined the line-up before a failed "Stop asking"".

#### Scenario: Stop asking fails
- **WHEN** the server answers "Stop asking" with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Mia stays asked

### Requirement: Failed save from the step
A save that fails without an answer of the server or with an unexpected status SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error in the region with `role="alert"`, and the step SHALL stay open with every value.

#### Scenario: Failed save
- **WHEN** the server answers the save from the step with status 500
- **THEN** the region with `role="alert"` shows "This did not work. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error and the step stays open with every value

### Requirement: Plain text part of the reminder of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button, a line `---` in place of the rule and the blocks of the gatherings of the mail of a project. The name of the ensemble SHALL start the part as `mail-delivery` requires for every mail.

#### Scenario: English plain text with one gathering
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming only "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027 to the English-speaking member Clara on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "one open gathering", "", "Hello Clara,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not arrive.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gathering to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text with the name of the ensemble
- **WHEN** Adunata sends the same reminder to a German-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the plain text part starts with the name of the ensemble and an empty line, then holds "Weihnachtsoratorium 2027", "one open gathering", in German "ein offenes Treffen", the request in German and "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.", before the link

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a reminder by mail with a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

### Requirement: Closing the dialog "Remind the line-up?" during the send
While the send runs, Escape, "Back" and a click outside the dialog SHALL leave it open, and "Back" SHALL be disabled like "Send reminders". The dialog SHALL close on its own only after a successful send, as "Notice after reminding the line-up" describes. After a failed send "Back", Escape and a click outside SHALL close it again. While the send is running the button "Remind line-up" SHALL stay `aria-disabled` and open no dialog.

#### Scenario: Closing during the send
- **WHEN** an organizer presses "Send reminders" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the notice appears and holds the focus

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Send reminders" and the server has not answered yet
- **THEN** "Back" and "Send reminders" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Send reminders" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Send reminders", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Remind line-up"

#### Scenario: Button during the send
- **WHEN** the send runs
- **THEN** the button "Remind line-up" has `aria-disabled="true"`

### Requirement: Reading the member again after a mail to one member of the line-up
After a "Send invitation" or "Send reminder" that reaches nobody and after every failed one the section "Link to the project" SHALL read the member again behind the question, also when no answer arrives, apart from a status 404. The text of the failure SHALL stay in the question.

#### Scenario: Reminder fails
- **WHEN** the server answers "Send reminder" on the page of Clara Grün with status 500
- **THEN** the question stays open with "This did not work. If it happens again, tell the operator the error {id}." and the section reads Clara again

#### Scenario: Answer is lost
- **WHEN** the server sends the mail after "Send invitation" on the page of Clara Grün and its answer never arrives
- **THEN** the question stays open with "The server did not answer. Try again in a moment." and the section behind it shows the state of the new link and mail

### Requirement: Return to a form left during a wait
An answer that arrives while the form of a gathering is left SHALL still show in the form and in the step "Check the change". An organizer who comes back before the next page opened SHALL find a stored gathering named as saved and SHALL never store it twice. An answer that stores nothing SHALL leave the form usable without a saved line.

#### Scenario: Back after a save stored while away
- **WHEN** an organizer presses "Save" in the form of a new gathering, chooses "Gatherings" in the header while `POST /api/gatherings` has not answered yet, the server answers 201 and the organizer goes back before the list of gatherings opened
- **THEN** the form names the gathering as saved, its days are empty, "Save" is enabled and exactly one `POST /api/gatherings` went out

#### Scenario: Back after the step saved while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 200 and the organizer goes back before the list of gatherings opened
- **THEN** the step is closed, the form names the gathering as saved and "Save" is enabled

#### Scenario: Back after the step failed while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 500 and the organizer goes back before the list of gatherings opened
- **THEN** the step shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled

#### Scenario: Back after the step opened while away
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, the check answers with members who enter and the organizer goes back before the list of gatherings opened
- **THEN** the step "Check the change" is open, "Save and add to the project" is enabled and no `PUT /api/gatherings/{id}` went out

#### Scenario: Back after the step was refused as changed while away
- **WHEN** the server refuses the save from the step with `changed` while the organizer chose "Gatherings" in the header, and the organizer goes back before the list of gatherings opened
- **THEN** no further check of the join went out, the step is closed and "Save" of the form is enabled

#### Scenario: Back after the session ended while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, and the save answers 401 before the list of gatherings opened
- **THEN** the sign-in page opens, says that the last change is not saved, and the list of gatherings opens after the next sign-in

### Requirement: Focus after a failed save from the step "Check the change"
When a save from the step ends and the step stays open with an error in its region with `role="alert"`, the focus SHALL lie on "Save and add to the project" once it is enabled again, never on the body of the page.

#### Scenario: Focus after a failed save from the step
- **WHEN** the server answers the save from the step with status 500
- **THEN** the step stays open, its region with `role="alert"` shows "This did not work. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

### Requirement: Focus after a failed save of a project
After a save of the form of a project that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 for a field of the form SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Sommer" in the form of a new project, presses "Save" and the server answers `POST /api/projects` with status 500
- **THEN** the alert region shows "This did not work. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refusal without a field of the form
- **WHEN** an organizer presses "Save" in the form of a new project and the server answers with 422 and an empty list of errors
- **THEN** the alert region shows "This was not accepted. Note your entries and reload the page, because it then loses them." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new project with 422 for the field "Name"
- **THEN** the field "Name" has the focus

### Requirement: Failed removal from the line-up
A failed removal SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay in the line-up.

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows "This did not work. If it happens again, tell the operator the error {id}." inside the dialog and Clara stays in the line-up

### Requirement: Parts of the mail "Notify line-up"
Both parts of the mail "Notify line-up" SHALL follow the order of the mail of a project. While one or more gatherings that the mail names have not begun, in place of the sentence about joining the HTML part SHALL hold the sentence of "Sentence before the button of the reminder of a project" and the plain text part the one of "Sentence before the link of the reminder of a project".

#### Scenario: English plain text with two gatherings
- **WHEN** Adunata sends the mail "Notify line-up" of Weihnachtsoratorium 2027 to the English-speaking member Mehmet on an instance without the name of the ensemble and without a contact mail address, naming "Probenwochenende Frühjahr" in Kloster Drübeck from Friday, March 12 to Sunday, March 14, 2027 with the last day to answer February 25, 2027 and "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "March 12 – December 17, 2027, 2 gatherings", "", "Hello Mehmet,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not arrive.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "Kloster Drübeck, March 2027", "Probenwochenende Frühjahr", "Friday, March 12 to Sunday, March 14, 2027", "Answers until the end of February 25, 2027", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gatherings to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: Order of the HTML part
- **WHEN** Adunata sends the same mail on an instance with the name of the ensemble
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the project in the only `h1`, the line of the span, the greeting, the request, "Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the two gatherings by first day and the sentence about the calendar file

### Requirement: Focus and closing of the dialog of "Notify line-up" on the page of a project
The dialog SHALL place the focus and close as the dialog "Remind the line-up?" does, before, during and after a failed send, with "Notify" in place of "Send reminders" and "Notify line-up" as the button that gets the focus back. A failed send SHALL show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside the dialog.

#### Scenario: Closing without a send
- **WHEN** an organizer opens the dialog and presses Enter, another time Escape and another time clicks outside it
- **THEN** the focus first lies on "Back", each time the dialog closes, the focus returns to "Notify line-up" and no request reaches the server

#### Scenario: Close attempt during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open and "Back" and "Notify" are disabled

#### Scenario: Failed send
- **WHEN** the server answers with status 500
- **THEN** the dialog stays open, shows "This did not work. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Notify" is enabled and has the focus

### Requirement: Failed load of the section "Shortlisted"
When the shortlist cannot load, the section SHALL keep its heading without a count and "Shortlist members" and SHALL show "The server did not answer. Try again in a moment." with "Try again", which loads the shortlist again. When only the sections of the ensemble cannot load, the section SHALL show the names as one list without groups and no failure, because the section "Line-up" shows it.

#### Scenario: Shortlist fails
- **WHEN** the server answers the shortlist with status 500 and then, after "Try again", with one member
- **THEN** the section first reads "Shortlisted" with "Shortlist members" and the failure, while the section "Line-up" shows its members, and then "Shortlisted (1)" with the name

#### Scenario: Sections of the ensemble fail
- **WHEN** the shortlist loads with 3 members and the server answers the sections with status 500
- **THEN** the section "Shortlisted" shows the 3 names as one list, and the page shows exactly one "The server did not answer. Try again in a moment.", in the section "Line-up"

### Requirement: Failed save of the shortlist
A failed save of the shortlist SHALL behave as "Failed save of the line-up" describes.

#### Scenario: Server fails
- **WHEN** the server answers "Save" with status 500
- **THEN** the bar shows "This did not work. If it happens again, tell the operator the error {id}.", every tick stays and the next change of a tick hides the error

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers "Save" with status 404
- **THEN** every tick stays and the bar shows "This project no longer exists." with the link "To the gatherings"

### Requirement: Reply sentence of the mail "Invite again"
When the operator set no contact mail address, the HTML part SHALL use `reminder-mail-reply-button`, "Answer with the button. A reply to this mail does not arrive.", and the plain text part SHALL use `reminder-mail-reply-link`, "Answer through the link. A reply to this mail does not arrive.". With a contact mail address, both parts SHALL follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: Reply sentence with a contact mail address
- **WHEN** Adunata sends the mail "Invite again" to an English-speaking member on an instance with a contact mail address
- **THEN** the paragraph before the button reads "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button." and the plain text part holds the same sentences with "Answer through the link." at the end

#### Scenario: HTML part with the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 to an English-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the HTML part holds the hidden preheader "We are asking once more whether you take part.", the name of the project in the only `h1`, the request "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", the sentence "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the named gatherings and the sentence about the calendar file, and no description of the project

### Requirement: Sentence before the button of the reminder of a project
The sentence before the button SHALL be `reminder-mail-reply-button`, with and without the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer with the button.", in German "Antworte über den Button.".

#### Scenario: Without the name of the ensemble
- **WHEN** Adunata sends the reminder on an instance without the name of the ensemble and without a contact mail address
- **THEN** the sentence before the button reads "Answer with the button. A reply to this mail does not arrive."

#### Scenario: With a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the sentence before the button reads "Answer with the button.", in German "Antworte über den Button."

### Requirement: Sentence before the link of the reminder of a project
The sentence before the link in the plain text part SHALL be `reminder-mail-reply-link`, with and without the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer through the link.", in German "Antworte über den Link.".

#### Scenario: Plain text with a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the line before the link reads "Answer through the link.", in German "Antworte über den Link."

### Requirement: Reading the line-up again after a failed mail to the line-up
After a failed "Notify line-up" or "Remind line-up" the page of the project SHALL read the line-up again behind the open dialog, also when no answer arrives, apart from a status 404. The dialog SHALL stay open and show the text of the failure without waiting for this read. The buttons of the section "Line-up" and the count and names in the dialog SHALL then follow the new read.

#### Scenario: Further members join before the answer is lost
- **WHEN** the page offers "Notify line-up (3)", the server notifies the 3 members, its answer never arrives and another organizer has added 2 members who are not notified yet meanwhile
- **THEN** the dialog stays open with "The server did not answer. Try again in a moment." and names only these 2 members, and behind it the button reads "Notify line-up (2)"

#### Scenario: Answer to the reminder is lost
- **WHEN** an organizer sends the reminder to Ben and Clara, Clara answered her last open gathering meanwhile and the answer of the server never arrives
- **THEN** the dialog stays open with "The server did not answer. Try again in a moment." and names only Ben, and behind it the button reads "Remind line-up (1)"

#### Scenario: Read gets no answer
- **WHEN** the send fails with status 500 and the read of the line-up after it gets no answer
- **THEN** the dialog shows the text of the failure and "Back" closes it

#### Scenario: Project is gone
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open with "This project no longer exists." and the page does not read the line-up again

### Requirement: Failed mail to the line-up that leaves no recipient
When the read after a failed send finds no recipient, the dialog SHALL stay open with its title, the text of the failure and "Back" alone, without the question, the names and the button that sends. "Back" SHALL have the focus. Behind the dialog the button that opened it SHALL be missing. When the dialog then closes, the focus SHALL be on the main heading of the page.

#### Scenario: Answer to the notification is lost
- **WHEN** an organizer confirms "Notify line-up (11)", the server notifies the 11 members, who all have an open gathering, and its answer never arrives
- **THEN** the dialog "Notify the line-up?" shows "The server did not answer. Try again in a moment." and offers only "Back", and once the organizer pressed "Back" the section offers "Remind line-up (11)" and no "Notify line-up" and the main heading has the focus

### Requirement: Failed send from the shortlist
When a send fails, the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. An unknown project SHALL give "This project no longer exists.". A send that Adunata refuses or that fails before it is stored SHALL change nothing.

#### Scenario: Server fails
- **WHEN** the server answers the send with status 500 and an identifier
- **THEN** the dialog stays open with its names and "This did not work. If it happens again, tell the operator the error {id}."

#### Scenario: Database fails in the middle
- **WHEN** the database fails after the first of two mails is queued
- **THEN** both members stay on the shortlist, nobody is asked and the outbox holds no new mail

#### Scenario: Project deleted meanwhile
- **WHEN** the server answers the send with status 404
- **THEN** the dialog stays open and shows "This project no longer exists."

### Requirement: Reading the page again after a failed send from the shortlist
After a failed send, unless the project is gone or the session ended, the page SHALL read its data again. The dialog SHALL stay open with its error, also when the page then no longer offers the button or shows no box.

#### Scenario: Lost answer of a send that took effect
- **WHEN** a project shortlists Mia and Ben, the server invites both, the answer is lost and the page has read its data again
- **THEN** the dialog still shows "The server did not answer. Try again in a moment.", and behind it the section reads "Shortlisted (0)" and the trigger "Asked (2)"

#### Scenario: Closing after the lost answer
- **WHEN** the organizer then presses "Back"
- **THEN** the dialog closes, the page offers no button "Send invitations" and the main heading has the focus

#### Scenario: Second press after the lost answer
- **WHEN** the organizer presses "Send invitations" in that dialog once more instead
- **THEN** no further mail is queued, the links of the first mails still work and "Nobody new to invite." holds the focus

#### Scenario: Lost request
- **WHEN** the request never reached the server
- **THEN** the dialog shows the same error, both members are still under "Shortlisted (2)" and a second press invites them

## REMOVED Requirements

### Requirement: Reply sentence of the mail "Invite again" with the name of the ensemble
**Reason**: The variants of the reply sentence for an instance with the name of the ensemble are gone, because the sentence no longer names the product.
**Migration**: "Reply sentence of the mail "Invite again"" covers both cases and keeps the scenario.
