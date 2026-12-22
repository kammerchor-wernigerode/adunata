# Spec Delta

## ADDED Requirements

### Requirement: Question before deleting a member
The button "Delete member", in German "Mitglied löschen", of the form of a member SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the form as its description. After the confirmation the form SHALL send the deletion and on success open the member list with the alert "{name} was deleted.", in German "{name} ist gelöscht.".

#### Scenario: Question
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out and the question "Delete Anna Bergmann?", in German "Anna Bergmann löschen?", shows "This also removes all invitations, responses and waiting mail of Anna Bergmann." and the buttons "Back", in German "Zurück", and "Delete member"

#### Scenario: Confirm
- **WHEN** the organizer presses "Delete member" in the question
- **THEN** the form sends the deletion once and on success opens the member list with the alert "Anna Bergmann was deleted.", in German "Anna Bergmann ist gelöscht."

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out, the member stays and the form shows no message about it

### Requirement: Refused deletion of a member
When the server refuses the deletion of a member with a reason, the question SHALL stay open and show that reason as an `Alert` of the kind error in a region with `role="alert"` inside the dialog, and the member SHALL stay. The focus SHALL move to "Back", because a new try cannot succeed. Closing and opening the question SHALL remove the reason.

#### Scenario: Last organizer
- **WHEN** an organizer confirms the deletion of the only active organizer and the server refuses it
- **THEN** the question stays open and shows "The instance needs at least one active organizer.", in German "Die Instanz braucht mindestens einen aktiven Organisator.", inside the dialog, "Back" has the focus and the member stays

#### Scenario: Reason is gone after a new opening
- **WHEN** the question shows that reason, the organizer presses "Back" and opens the question again
- **THEN** the question shows no alert

### Requirement: Member deleted meanwhile
When the server answers the deletion of a member with status 404, the form SHALL treat the member as deleted and open the member list as after a deletion.

#### Scenario: Deleted in another window
- **WHEN** an organizer confirms the deletion of Anna Bergmann, whom another organizer deleted meanwhile, so the server answers with status 404
- **THEN** the member list opens with the alert "Anna Bergmann was deleted." and no error shows

## MODIFIED Requirements

### Requirement: Long name in the texts of deleting a member
The sentence of consequence and the question before the deletion of a member SHALL wrap a name without spaces, the sentence inside the page and the question inside the dialog.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete member" on the form of a member whose last name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the sentence of consequence on the page and the title and the description of the question show the whole name, and neither the page nor the dialog scrolls horizontally

## REMOVED Requirements

### Requirement: Withdraw period of a deletion
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a member".

### Requirement: Notice during the withdraw period
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a member".

### Requirement: Withdraw bar in forced colours and reduced motion
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a member".
