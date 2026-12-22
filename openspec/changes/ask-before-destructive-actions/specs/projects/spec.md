# Spec Delta

## ADDED Requirements

### Requirement: Question before removing from the line-up
"Remove from the line-up", in German "Aus den Mitwirkenden nehmen", SHALL open the question "Remove {name} from the line-up?", in German "{name} aus den Mitwirkenden nehmen?", as "Question before a destructive action" of `user-interface` describes, with the sentences of consequence of the section "Line-up" as its description. The button on the page SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün, whose section reads "Clara Grün then stands at no upcoming gathering of the project. One acceptance lapses."
- **THEN** no request goes out and the question "Remove Clara Grün from the line-up?", in German "Clara Grün aus den Mitwirkenden nehmen?", shows those sentences and the buttons "Back", in German "Zurück", and "Remove from the line-up"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Clara stays in the line-up

### Requirement: Member asked again behind the question
When the member is asked again while the question of "Remove from the line-up" is open, the question SHALL stay open. Once it closes, the page SHALL show the view of an asked member with the focus on the main heading.

#### Scenario: Back after the member is asked again
- **WHEN** another organizer takes Clara Grün out of the line-up and asks her again while the question is open, the page loads again and the organizer presses "Back"
- **THEN** no request goes out, the page shows "Stop asking" and the main heading has the focus

### Requirement: Question before "Stop asking"
"Stop asking", in German "Nicht mehr anfragen", SHALL open the question "Stop asking {name}?", in German "{name} nicht mehr anfragen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence that the page shows for the action as its description. The button on the page SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander
- **THEN** no request goes out and the question "Stop asking Mia Zander?", in German "Mia Zander nicht mehr anfragen?", shows "The link to the project stops working then.", in German "Der Link zum Projekt gilt danach nicht mehr.", and the buttons "Back", in German "Zurück", and "Stop asking"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Mia stays asked

### Requirement: Question before deleting a project
The section's button "Delete project", in German "Projekt löschen", SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section as its description. The button SHALL keep the variant `outline`.

#### Scenario: Question
- **WHEN** an organizer presses "Delete project" in the form of the project Weihnachtsoratorium, which has no gathering
- **THEN** no request to delete goes out and the question "Delete Weihnachtsoratorium?", in German "Weihnachtsoratorium löschen?", shows "This also removes the line-up, the asked members and the links to the project." and the buttons "Back", in German "Zurück", and "Delete project"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out and the project stays

### Requirement: Outcome of a confirmed removal from the line-up
After the confirmation of the question, Adunata SHALL take the member out of the line-up and open the page of the project with "{name} was removed from the line-up.", in German "{name} ist aus den Mitwirkenden genommen.", as an `Alert` of the kind success with `data-arrival-focus`. When the member left the line-up meanwhile, the page of the project SHALL open without that alert.

#### Scenario: Confirm
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün and confirms the question
- **THEN** Clara is out of the line-up and the page of the project opens with the focus on "Clara Grün was removed from the line-up."

#### Scenario: Member left while the question is open
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the page of Clara loads again
- **THEN** no request to remove goes out and the page of the project opens in place of the page with the question

#### Scenario: Member left meanwhile
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the organizer confirms it
- **THEN** the page of the project opens without "Clara Grün was removed from the line-up."

### Requirement: Failed removal from the line-up
A failed removal SHALL show the text of `error-unexpected` in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay in the line-up.

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows the text of `error-unexpected` inside the dialog and Clara stays in the line-up

### Requirement: Outcome of a confirmed "Stop asking"
Once the question is confirmed, Adunata SHALL end the asked state of the member, make the link to the project invalid, delete the declines the member stored as an asked member of this project and send no mail. A mail of the project that still waits in the outbox SHALL go out and carry the link that no longer works. The page of the project SHALL open with "{name} is no longer asked.", in German "{name} ist nicht mehr angefragt.", as an `Alert` of the kind success with `data-arrival-focus`.

#### Scenario: Confirm
- **WHEN** an organizer presses "Stop asking" on the page of Mia Zander, who declined one gathering, and confirms the question
- **THEN** Mia is not asked, her link opens the page of an invalid link, her decline is gone, the outbox holds no new mail and the page of the project opens with the focus on "Mia Zander is no longer asked."

## MODIFIED Requirements

### Requirement: Deleting a project
Deleting a project SHALL delete its line-up, its asked members with their stored declines, every link to it and every mail of the project, and keep every invitation. It SHALL delete all of them and the project in one action or nothing at all. After the confirmation of the question Adunata SHALL delete the project and open the gathering list with its notice. A failed deletion SHALL show the text of `error-unexpected` in the open question, and the project SHALL stay.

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
- **THEN** the question stays open and shows the text of `error-unexpected`, and the form stays behind it

#### Scenario: Database fails in the middle of a deletion
- **WHEN** an organizer deletes a project and the database fails after the line-up is removed
- **THEN** Adunata answers with status 500, and the project, its line-up, its asked members, its links and its mails are all still there

### Requirement: Narrow page of one member
A name or a title of 100 characters on the page of one member SHALL break and never be cut. At 320 px, at 390 px with text at 200 % and in a wide container, in light and dark and with forced colours, the page SHALL scroll only vertically.

#### Scenario: Long name at enlarged text
- **WHEN** the page shows a member with a last name of 100 characters without spaces at 390 px with text at 200 %
- **THEN** the whole name is visible in the heading and the sentences and the page has no horizontal scrollbar

### Requirement: Failed "Stop asking"
A failed action SHALL show the text of `error-unexpected` in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay asked. After a failure the page SHALL read the member again. When that read shows that the member joined the line-up meanwhile, the question SHALL close and the page SHALL show the view of a member of the line-up without an error, with the focus on the main heading.

#### Scenario: Stop asking fails
- **WHEN** the server answers "Stop asking" with status 500
- **THEN** the question stays open, shows "Something went wrong. Try again." inside the dialog and Mia stays asked

#### Scenario: Member joined the line-up meanwhile
- **WHEN** Mia joins the line-up through her link while the question of "Stop asking" is open, and the organizer confirms, so the server answers with status 404
- **THEN** the question closes and the page shows the view of a member of the line-up with "Remove from the line-up" and "in the line-up" below the heading, shows no error and has the focus on the main heading

### Requirement: Long name in the texts of deleting a project
The question before the deletion of a project SHALL wrap a name without spaces inside the dialog.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete project" on the form of a project whose name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title of the question shows the whole name and neither the page nor the dialog scrolls horizontally

## REMOVED Requirements

### Requirement: Outcome of removing from the line-up
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Outcome of a confirmed removal from the line-up".

### Requirement: Error of removing from the line-up
**Reason**: The failure shows in the open question, so the region of its own and its width go away.
**Migration**: See "Failed removal from the line-up".

### Requirement: Outcome of "Stop asking"
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Outcome of a confirmed "Stop asking"".

### Requirement: Button for deleting a project
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a project".

### Requirement: Notice while a deletion is pending
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a project".

### Requirement: Notice while the time stands
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a project".

### Requirement: Withdrawing a deletion
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a project".

### Requirement: Withdraw period of removing from the line-up
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before removing from the line-up".

### Requirement: Status region of the withdraw period of removing from the line-up
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before removing from the line-up".

### Requirement: Withdraw period of "Stop asking"
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before "Stop asking"".

### Requirement: Message while the period of "Stop asking" runs
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before "Stop asking"".

### Requirement: Message while the time stands or after a withdrawal of "Stop asking"
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before "Stop asking"".
