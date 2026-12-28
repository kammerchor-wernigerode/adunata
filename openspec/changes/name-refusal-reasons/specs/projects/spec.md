# Spec Delta

## MODIFIED Requirements

### Requirement: Unexpected failure of saving a project
A save that fails for a reason that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives, as an error alert in the alert region, and every value SHALL stay.

#### Scenario: Unexpected failure
- **WHEN** the server answers a save with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and both fields keep their values

### Requirement: Save without a usable list of projects
When no usable list of projects came, because its load failed, paused offline or was cancelled, "Save" and "Save & add another" SHALL send nothing, SHALL show "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", in the alert region below the buttons, SHALL keep every value and SHALL load the list again.

#### Scenario: Save after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save"
- **THEN** the form sends no `POST /api/gatherings`, shows "Adunata did not answer. Try again in a moment." in the alert region below the buttons, keeps "Probe" as the title, stays at the address of the form and "Save" has the focus once it is enabled again

#### Scenario: Save and add another after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save & add another"
- **THEN** the form sends no `POST /api/gatherings`, shows "Adunata did not answer. Try again in a moment.", keeps "Probe" as the title, stays at the address of the form and "Save & add another" has the focus once it is enabled again

#### Scenario: Save while the list of projects waits for the network
- **WHEN** an organizer opens the form from the page of the project Sommer, the load of the list of projects is paused because the browser is offline, and the organizer presses "Save"
- **THEN** the form sends no `POST /api/gatherings`, shows "Adunata did not answer. Try again in a moment." and "Save" has the focus once it is enabled again

#### Scenario: Save again after the list of projects loads
- **WHEN** the organizer of the scenario "Save after the list of projects failed to load" presses "Save" again once `GET /api/projects` answers with a list holding Sommer
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` hold the id of Sommer and opens the page of Sommer

### Requirement: List of projects fails while the form of a gathering is left
When the organizer left the form before a usable list of projects came, the form SHALL show no alert, neither while it is left nor after the organizer comes back, and SHALL not load the list again until the organizer comes back to the form. This failed list is the one answer that "Return to a form left during a wait" does not show on return. "Form of a gathering left during a wait" says when the form counts as left and that it sends nothing then.

#### Scenario: List of projects fails while the form is left
- **WHEN** an organizer opens `/gatherings/new?project=7`, the first `GET /api/projects` fails, the organizer enters the title "Probe", presses "Save" while the next `GET /api/projects` has not answered yet, chooses "Gatherings" in the header while the list of gatherings has not answered yet, `GET /api/projects` then fails and the organizer goes back before the list of gatherings opened
- **THEN** no `POST /api/gatherings` went out, no further `GET /api/projects` went out before the organizer went back, and both while the form is left after `GET /api/projects` failed and after the organizer went back the form shows no "Adunata did not answer. Try again in a moment." and "Probe" is still the title

### Requirement: Focus after a save without a usable list of projects
After a save without a usable list of projects the focus SHALL lie on the pressed button, and a failure that repeats SHALL show anew, as "Focus after a failed save of a gathering" and "Alert region cleared by each press" of `gatherings` describe.

#### Scenario: List of projects fails twice in a row
- **WHEN** the organizer of the scenario "Save after the list of projects failed to load" presses "Save" again after the list failed to load again
- **THEN** the form sends no `POST /api/gatherings`, and the alert region shows "Adunata did not answer. Try again in a moment." as a new element that replaced the alert of the first press

### Requirement: Failed save on a card
A failed save that no field explains SHALL show the text that "Text of a failed action" of `user-interface` gives in a region of the card with `role="alert"` that exists before the alert, and every entered value SHALL stay.

#### Scenario: Server fails
- **WHEN** the server answers the save of a card with status 500
- **THEN** the card shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its alert region and keeps every entered value

### Requirement: Cards save on their own
Each card SHALL save on its own with its own "Save response". Several cards SHALL be open at once. A card SHALL keep its entries when another card saves.

#### Scenario: Two open cards
- **WHEN** a member chooses Yes and enters a comment on the first card and then saves No on the second
- **THEN** the first card still shows Yes and the comment and nothing of it is saved

#### Scenario: Reload fails after a save
- **WHEN** a member enters a comment on the first card, saves the second and the page then fails to load again
- **THEN** every card stays with the comment on the first card and the live region shows "Adunata did not answer. Try again in a moment."

### Requirement: Sending the invitation to a project
After "Send {count} invitations" the page of the project SHALL open with the success alert `invitations-sent`, such as "12 members invited.", in German "12 Mitglieder eingeladen.", which takes the focus through `data-arrival-focus`. When sending fails, the step "Check" SHALL stay with every tick and show the text that "Text of a failed action" of `user-interface` gives as an error alert in the region of the step. Without a usable answer, as "Request without a usable answer" of `user-interface` describes it, it SHALL show "The invitations were not sent. Try again." instead.

#### Scenario: Sent
- **WHEN** an organizer sends the invitation to 2 chosen members
- **THEN** the client sends `POST /api/projects/{id}/invitations` with exactly those two `memberIds` and the page of the project opens with "2 members invited." in a success alert that has the focus

#### Scenario: Sending fails
- **WHEN** the server answers the invitation with status 500
- **THEN** the step "Check" stays with every tick and shows "Adunata could not do this. If it happens again, tell the operator the error {id}."

#### Scenario: No gathering takes responses any more
- **WHEN** the server answers the invitation with status 422 and the code `noOpenGathering`
- **THEN** the step "Check" stays with every tick and shows "No gathering of this project takes responses at the moment.", in German "Zurzeit nimmt kein Treffen dieses Projekts Antworten an."

### Requirement: Error of the section "Asked" on the page of a project
When the asked members cannot load once the line-up and the sections have loaded, the page SHALL show the section "Asked" with the heading `h2` "Asked", in German "Angefragt", without a count and without a trigger, and below it `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" shows its error. While the line-up or the sections have no data, the section "Asked" SHALL show nothing.

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section "Asked" first shows the heading "Asked" and below it "Adunata did not answer. Try again in a moment." with the button "Try again", and then the trigger "Asked (1)" and the name "Mia Zander"

#### Scenario: Nothing while the sections load
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and the sections have not answered yet
- **THEN** the page shows no heading "Asked" and no "Adunata did not answer. Try again in a moment."

### Requirement: Error of the sections "Asked" and "Line-up" together on the page of a project
When the asked members cannot load while the section "Line-up" shows its error, because the line-up or the sections cannot load, the page SHALL show one alert with one "Try again" in the section "Line-up", SHALL leave the section "Asked" out, and "Try again" SHALL load the failed lists and the asked members again. The page SHALL never show two alerts for one failed load, not even for a moment.

#### Scenario: Asked members and line-up fail to load
- **WHEN** the server answers the list of asked members and the line-up with status 500 and then, after "Try again", with one asked member and an empty line-up
- **THEN** the page first shows exactly one "Adunata did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked", and then the empty line-up and the open trigger "Asked (1)"

#### Scenario: Asked members and sections fail to load
- **WHEN** the line-up loads and the server answers the list of asked members and the sections with status 500
- **THEN** the page shows exactly one "Adunata did not answer. Try again in a moment." and one button "Try again", both in the section "Line-up", and no heading "Asked"

#### Scenario: Sections fail after the asked members
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and only then answers the sections with status 500
- **THEN** at no moment does the page show more than one "Adunata did not answer. Try again in a moment.", and in the end the one alert stands in the section "Line-up"

#### Scenario: "Try again" after the asked members and the sections failed
- **WHEN** the line-up loads empty, the server answers the list of asked members and the sections with status 500 and then, after "Try again" in the section "Line-up", with one asked member and the sections
- **THEN** the page shows the section "Line-up" without an alert and the open trigger "Asked (1)"

### Requirement: Failed "Invite again" for one member
When the server invites nobody, because the member left the asked state meanwhile or has no gathering left to name, the page SHALL show "No invitation went out, because {name} is inactive, in the line-up already or taken off every gathering.", in German "Es ging keine Einladung hinaus, weil {name} inaktiv ist, schon mitwirkt oder von jedem Treffen genommen ist.", in its region with `role="alert"` and read the member again.

#### Scenario: Member joined meanwhile
- **WHEN** Mia answered Yes through her link after the organizer opened her page, and the organizer presses "Invite again"
- **THEN** the outbox holds no new mail, the page shows "No invitation went out, because Mia Zander is inactive, in the line-up already or taken off every gathering." in its region with `role="alert"` and then the view of a member of the line-up

### Requirement: Missing or failed "Add to the line-up"
For an inactive asked member "Add to the line-up" and its sentence SHALL be missing. A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"`. When the member does not stand in the line-up afterwards, because the member became inactive meanwhile, the page SHALL show "Only active members can join the line-up.", in German "Nur aktive Mitglieder können mitwirken.", in that region.

#### Scenario: Inactive asked member
- **WHEN** an organizer opens the page of an inactive asked member
- **THEN** the section "Line-up" offers "Stop asking" and no "Add to the line-up"

#### Scenario: Member turned inactive meanwhile
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, who turned inactive after the page opened
- **THEN** the page shows "Only active members can join the line-up." in its region with `role="alert"` and no notice "Mia Zander is in the line-up now."

### Requirement: Reading the member again after "Add to the line-up"
After the action "Add to the line-up" the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Only after a status 404 it SHALL not read again, because the page would then close before anyone reads the reason. Until that read ends, "Add to the line-up" and "Stop asking" SHALL stay disabled. Once it ends, also when it fails or throws, both SHALL be usable again.

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"` and then "in the line-up" below the heading and the section "Line-up" of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "Adunata did not answer. Try again in a moment." and then the view of a member of the line-up, without a reload

#### Scenario: Buttons disabled while the member is read again
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action has not ended yet
- **THEN** "Add to the line-up" and "Stop asking" are disabled

#### Scenario: Buttons usable after a failed read
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action rejects
- **THEN** "Add to the line-up" and "Stop asking" are enabled again without a reload

### Requirement: Failed "Stop asking"
A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay asked. After a failure the page SHALL read the member again. When that read answers with status 404, the page and the question SHALL stay open with "{name} no longer belongs to this project.", in German "{name} gehört nicht mehr zu diesem Projekt." When that read shows that the member joined the line-up meanwhile, the question SHALL close and the page SHALL show the view of a member of the line-up without an error, with the focus on the main heading.

#### Scenario: Stop asking fails
- **WHEN** the server answers "Stop asking" with status 500
- **THEN** the question stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog and Mia stays asked

#### Scenario: Member joined the line-up meanwhile
- **WHEN** Mia joins the line-up through her link while the question of "Stop asking" is open, and the organizer confirms, so the server answers with status 404
- **THEN** the question closes and the page shows the view of a member of the line-up with "Remove from the line-up" and "in the line-up" below the heading, shows no error and has the focus on the main heading

### Requirement: Failed save from the step
A save that fails without an answer of the server or with an unexpected status SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error in the region with `role="alert"`, and the step SHALL stay open with every value.

#### Scenario: Failed save
- **WHEN** the server answers the save from the step with status 500
- **THEN** the region with `role="alert"` shows "Adunata could not do this. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error and the step stays open with every value

### Requirement: Dialog "Remind the line-up?"
"Remind line-up" SHALL open a `Dialog` with a focus trap. The title SHALL read "Remind the line-up?", in German "Mitwirkende erinnern?". The buttons SHALL be `overview-remind-back` and `overview-remind-send`. When sending fails the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in its region with `role="alert"`.

#### Scenario: One recipient
- **WHEN** an organizer presses "Remind line-up (1)" with the recipient Ben Adler
- **THEN** the dialog shows "Remind the line-up?", "One member of the line-up receives a new link to the project. Their old link stops working then.", "Ben Adler", and "Back" holds the focus

#### Scenario: Failed send
- **WHEN** the server answers the reminder with status 500
- **THEN** the dialog stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"`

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
- **THEN** the dialog is still open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Remind line-up"

#### Scenario: Button during the send
- **WHEN** the send runs
- **THEN** the button "Remind line-up" has `aria-disabled="true"`

### Requirement: Sending "Resend"
"Resend" SHALL send the reminder of the project to this member alone without a dialog. The page SHALL then show the state of the new link and mail and the notice "Reminder sent to {name}.", in German "Erinnerung an {name} gesendet.", as an `Alert` of the kind success that takes the focus. When the server reminds nobody, the section SHALL show "No reminder went out, because {name} is inactive, no longer in the line-up or has no open gathering left to answer.", in German "Es ging keine Erinnerung hinaus, weil {name} inaktiv ist, nicht mehr mitwirkt oder kein offenes Treffen mehr zu beantworten hat.", in its region with `role="alert"`. After that and after every failure it SHALL read the member again, apart from a status 404, whose text SHALL stay on the page.

#### Scenario: Resend to one member
- **WHEN** an organizer presses "Resend" on the page of Clara Grün, who has an open gathering
- **THEN** the outbox holds one reminder of the project to Clara, her old link opens the page of an invalid link and the page shows "Reminder sent to Clara Grün." with the focus

#### Scenario: Member answered meanwhile
- **WHEN** Clara answered her last open gathering after the organizer opened her page, and the organizer presses "Resend"
- **THEN** the outbox holds no new mail and the section shows "No reminder went out, because Clara Grün is inactive, no longer in the line-up or has no open gathering left to answer." in its region with `role="alert"`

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
- **THEN** the step shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled

#### Scenario: Back after the step opened while away
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, the check answers with members who enter and the organizer goes back before the list of gatherings opened
- **THEN** the step "Check the change" is open, "Save and add to the project" is enabled and no `PUT /api/gatherings/{id}` went out

#### Scenario: Back after the step was refused as changed while away
- **WHEN** the server refuses the save from the step with `changed` while the organizer chose "Gatherings" in the header, and the organizer goes back before the list of gatherings opened
- **THEN** no further check of the join went out, the step is closed and "Save" of the form is enabled

#### Scenario: Back after the session ended while away
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, the save answers 401 and the organizer goes back before the list of gatherings opened
- **THEN** the sign-in page did not open and "Save and add to the project" is enabled

### Requirement: Failure after the save from the step "Check the change"
When the server took the save from the step "Check the change" with 200 and a later part of that save fails, the step SHALL close and the form SHALL show "Your change is saved, but the next page did not open. Reload the page.", in German "Deine Änderung ist gespeichert, aber die nächste Seite ging nicht auf. Lade die Seite neu.", in its alert region with every value and the focus on "Save". The step SHALL never open again with an enabled "Save and add to the project" for that save, and the form SHALL send exactly one `PUT /api/gatherings/{id}`.

#### Scenario: Failure after the server took the save
- **WHEN** an organizer chooses "Save and add to the project" in the step, the server answers the save with 200 and a step of the form after that answer throws, before the overview of the gathering opens
- **THEN** the step is closed, the form shows "Your change is saved, but the next page did not open. Reload the page." in its alert region, "Save" has the focus and the form sent exactly one `PUT /api/gatherings/{id}`

### Requirement: Focus after a failed save from the step "Check the change"
When a save from the step ends and the step stays open with an error in its region with `role="alert"`, the focus SHALL lie on "Save and add to the project" once it is enabled again, never on the body of the page.

#### Scenario: Focus after a failed save from the step
- **WHEN** the server answers the save from the step with status 500
- **THEN** the step stays open, its region with `role="alert"` shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save and add to the project" is enabled and has the focus

### Requirement: Focus after a failed save of a project
After a save of the form of a project that fails and shows its text in the alert region, the focus SHALL lie on "Save", in German "Speichern", once it is enabled again, unless the person has moved the focus out of the form during the save. The focus SHALL never lie on the body of the page. A refusal with 422 for a field of the form SHALL still move the focus to the first refused field.

#### Scenario: Failed save
- **WHEN** an organizer enters the name "Sommer" in the form of a new project, presses "Save" and the server answers `POST /api/projects` with status 500
- **THEN** the alert region shows "Adunata could not do this. If it happens again, tell the operator the error {id}." and "Save" is enabled and has the focus

#### Scenario: Refusal without a field of the form
- **WHEN** an organizer presses "Save" in the form of a new project and the server answers with 422 and an empty list of errors
- **THEN** the alert region shows "Adunata did not accept this. Note your entries and reload the page, because it then loses them." and "Save" is enabled and has the focus

#### Scenario: Refused field keeps the focus
- **WHEN** the server refuses a save of the form of a new project with 422 for the field "Name"
- **THEN** the field "Name" has the focus

### Requirement: Deleting a project
Deleting a project SHALL delete its line-up, its asked members with their stored declines, every link to it and every mail of the project, and keep every invitation. It SHALL delete all of them and the project in one action or nothing at all. After the confirmation of the question Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, and the project SHALL stay.

#### Scenario: Delete
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium and confirms the question
- **THEN** the project is deleted and the gathering list opens with "Weihnachtsoratorium was deleted."

#### Scenario: Deleting keeps the invitations
- **WHEN** an organizer deletes a project whose line-up stands at a gathering
- **THEN** the line-up is gone, every invitation of the gathering stays and the outbox of mails holds no new mail

#### Scenario: Deleting removes asked members and links
- **WHEN** an organizer deletes a project with an asked member who declined one of its gatherings
- **THEN** the asked member, the stored decline and the link to the project are gone and the outbox of mails holds no new mail

#### Scenario: Deleting removes the mails of the project
- **WHEN** an organizer deletes a project with a sent mail and a waiting mail of the project
- **THEN** both mails are gone and the gatherings of the project stay

#### Scenario: Deletion fails
- **WHEN** the server answers the deletion with status 500
- **THEN** the question stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", and the form stays behind it

#### Scenario: Database fails in the middle of a deletion
- **WHEN** an organizer deletes a project and the database fails after the line-up is removed
- **THEN** Adunata answers with status 500, and the project, its line-up, its asked members, its links and its mails are all still there

### Requirement: Failed save of the line-up
A failed save of the line-up SHALL show the text that "Text of a failed action" of `user-interface` gives as an error alert in the region of the bar, SHALL keep every tick and SHALL hide the error at the next change of a tick.

#### Scenario: Failed save
- **WHEN** the server answers "Save" with status 500
- **THEN** the region of the bar shows "Adunata could not do this. If it happens again, tell the operator the error {id}.", every tick stays, and ticking another row hides the error

### Requirement: Failed removal from the line-up
A failed removal SHALL show the text that "Text of a failed action" of `user-interface` gives in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay in the line-up.

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows "Adunata could not do this. If it happens again, tell the operator the error {id}." inside the dialog and Clara stays in the line-up

### Requirement: Section "Link to the project" on the page of one member
For every member who is asked or in the line-up the page of the member SHALL show the section "Link to the project", in German "Link zum Projekt", with a heading `h2`. While the state of the link is `active` the section SHALL offer `invitation-revoke`. A revoked or expired link SHALL offer no `invitation-revoke`. A failed action SHALL show the text that "Text of a failed action" of `user-interface` gives as an `Alert` of the kind error in a region with `role="alert"`. After an action that the server answers with status 404 the page SHALL stay open with that text and SHALL not read the member again, because that read would open the page of the project before anyone reads the reason.

#### Scenario: Member of the line-up who joined through the link
- **WHEN** an organizer opens the page of Clara, who joined the line-up by answering Yes through her link, whose mail of the project was sent and who has answered every gathering that takes responses
- **THEN** the section reads "link works, mail sent", in German "Link gültig, Mail verschickt", and offers "Revoke link" and neither "Invite again" nor "Resend"

#### Scenario: Asked member of a past project
- **WHEN** an organizer opens the page of the asked member Mia, whose link was never revoked and whose mail of the project was sent, the day after the last day of the last gathering of the project
- **THEN** the section reads "link expired, mail sent" and offers neither "Revoke link" nor "Invite again" nor "Resend"
