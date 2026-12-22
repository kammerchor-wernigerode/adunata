# Spec Delta

## ADDED Requirements

### Requirement: Focus after cancelling a gathering
After a confirmed cancellation the button "Cancel gathering" is gone, so the focus SHALL move to the statement "Cancelled", in German "Abgesagt", in the head of the overview. The focus SHALL never stay on the body of the page.

#### Scenario: Focus on the statement
- **WHEN** an organizer confirms the question "Cancel Probe?" and the cancellation succeeds
- **THEN** the focus is on "Cancelled", in German "Abgesagt", in the head of the overview

### Requirement: Question before cancelling a gathering
"Cancel gathering", in German "Treffen absagen", SHALL open the question "Cancel {title}?", in German "{title} absagen?", as "Question before a destructive action" of `user-interface` describes. For a gathering in no project whose invitations are all known and notified, its description SHALL read "Every invited member is informed by mail.", in German "Alle Eingeladenen werden per Mail informiert.". The button "Cancel gathering" SHALL stay on the page while the question is open.

#### Scenario: Question
- **WHEN** an organizer presses "Cancel gathering" on the overview of the gathering "Probe" in no project whose invitations are all notified
- **THEN** no request goes out and the question "Cancel Probe?", in German "Probe absagen?", shows "Every invited member is informed by mail." and the buttons "Back", in German "Zurück", and "Cancel gathering"

#### Scenario: Confirm
- **WHEN** the organizer presses "Cancel gathering" in the question
- **THEN** the request to cancel goes out once, the question closes and the overview shows the gathering as cancelled

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out, the gathering stays open and "Cancel gathering" has the focus

### Requirement: Gathering cancelled behind the question
When the server refuses the cancellation because the gathering was cancelled or has ended meanwhile, the question SHALL close without an error and the overview SHALL load again. When the gathering was deleted meanwhile, the gathering list SHALL open.

#### Scenario: Back after a cancellation by someone else
- **WHEN** another organizer cancels the gathering while the question is open, the overview loads again and the organizer presses "Back"
- **THEN** the question stayed open with its text until then, no request goes out and the focus is on "Cancelled"

#### Scenario: Cancelled meanwhile
- **WHEN** another organizer cancels the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows and the focus is on "Cancelled"

#### Scenario: Ended meanwhile
- **WHEN** the gathering ends while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows, the overview shows the gathering as ended and the focus is on the main heading

#### Scenario: Deleted meanwhile
- **WHEN** another organizer deletes the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the gathering list opens

### Requirement: Section and question to delete a gathering
The overview of a gathering SHALL show a section "Delete gathering", in German "Treffen löschen", below the section of invitations, in every state of the gathering, once the overview of the responses has loaded. Its button "Delete gathering" SHALL open the question "Delete {title}?", in German "{title} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section as its description. It SHALL sit outside the page header.

#### Scenario: Section in every state
- **WHEN** an organizer opens an open gathering, a cancelled one and an ended one
- **THEN** each overview shows the heading "Delete gathering" with the button "Delete gathering", in German "Treffen löschen", with the variant `outline`, and the header of a cancelled or ended gathering still shows no "Edit gathering"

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
- **THEN** the question stays open and shows the text of `error-unexpected` inside the dialog, and the overview stays behind it

#### Scenario: Gathering deleted meanwhile
- **WHEN** the server answers the deletion with status 404
- **THEN** the gathering list opens as after a deletion

## MODIFIED Requirements

### Requirement: Long title in the texts of deleting a gathering
The question before the deletion of a gathering SHALL wrap a title without spaces inside the dialog.

#### Scenario: Title of 100 characters
- **WHEN** an organizer presses "Delete gathering" on the overview of a gathering whose title has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title of the question shows the whole title and neither the page nor the dialog scrolls horizontally

## REMOVED Requirements

### Requirement: Section to delete a gathering
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Section and question to delete a gathering".

### Requirement: Warning while a gathering is deleted
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Section and question to delete a gathering".

### Requirement: Overview locked while a gathering is deleted
**Reason**: The withdraw period goes away. A modal dialog keeps the other controls of the overview out of reach while it is open.
**Migration**: See "Section and question to delete a gathering".

### Requirement: Warning while the rows of the overview are gone
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Text of an open question" of `user-interface`.

### Requirement: Section after the period while the rows of the overview are gone
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Text of an open question" of `user-interface`.
