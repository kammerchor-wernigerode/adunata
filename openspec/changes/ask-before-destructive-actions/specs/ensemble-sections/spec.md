# Spec Delta

## ADDED Requirements

### Requirement: Unsaved ticks in the question of deleting a section
While the list "Members" shows a tick that differs from the stored section of its member when the question opens, the description of the question SHALL end with "Your changes to the members are lost then.", in German "Deine Änderungen an den Mitgliedern gehen dabei verloren.".

#### Scenario: Unsaved changes of the members
- **WHEN** an organizer ticks a member without a section on the form of Alto and presses "Delete section"
- **THEN** the description of the question ends with "Your changes to the members are lost then."

#### Scenario: Ticks back as stored
- **WHEN** an organizer ticks a member on the form of Alto, clears the tick again and presses "Delete section"
- **THEN** the description of the question does not say "Your changes to the members are lost then."

### Requirement: Question before deleting a section
Below the form of an existing section the button "Delete section", in German "Register löschen", SHALL open the question "Delete {name}?", in German "{name} löschen?", as "Question before a destructive action" of `user-interface` describes, with the text about the members of the section as its description. After the confirmation the form SHALL send the deletion and on success open the list of sections with its report.

#### Scenario: Question
- **WHEN** an organizer presses "Delete section", in German "Register löschen", on the form of Alto while it has 22 members
- **THEN** no request to delete goes out and the question "Delete Alto?", in German "Alto löschen?", shows "Alto has 22 members. They have no section afterwards. Their invitations and responses stay." and the buttons "Back", in German "Zurück", and "Delete section"

#### Scenario: Confirm
- **WHEN** the organizer presses "Delete section" in the question
- **THEN** the request to delete goes out once and the list of sections opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to delete goes out and the section stays

### Requirement: Members text that does not load
When the members cannot be loaded, the alert of "Page that does not load" of the user interface SHALL stand in place of the text and the button "Delete section" SHALL be disabled until the text shows. While the question is open and while the deletion runs, the text SHALL keep the number it showed when the question opened, even when the members fail to load meanwhile.

#### Scenario: Members do not load
- **WHEN** an organizer opens the form of Alto and `GET /api/members` fails
- **THEN** the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", and the button "Delete section" is disabled

#### Scenario: Members fail while the question is open
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer confirms
- **THEN** the description keeps "Alto has 22 members.", the deletion goes through and the list opens with "Alto was deleted. 22 members now have no section."

#### Scenario: Back while the members fail
- **WHEN** an organizer presses "Delete section" on the form of Alto while it has 22 members, `GET /api/members` fails while the question is open and the organizer presses "Back"
- **THEN** no request to delete goes out, the section "Delete section" shows the alert with "Try again", in German "Erneut versuchen", in place of the text, the button "Delete section" is disabled and "Try again" has the focus

### Requirement: Alert after a confirmed deletion of a section
After the deletion of a section the list SHALL open with a success alert and the focus on it, with the name and the number of members of the section in the state of the navigation. For a section without members it SHALL say "Alt was deleted.", in German "Alt ist gelöscht."

#### Scenario: Confirm
- **WHEN** an organizer confirms the question of "Delete section", in German "Register löschen", on the form of Alt without members
- **THEN** the form sends the deletion, the list at `/settings/sections` opens with "Alt was deleted.", in German "Alt ist gelöscht.", and the focus on it, and Alt is no row of the list

## MODIFIED Requirements

### Requirement: Long name in the texts of deleting a section
The question before the deletion of a section SHALL wrap a name without spaces inside the dialog, as its sentence of consequence does inside the page.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete section" on the form of a section whose name has 100 characters without spaces, shown at 390 px with text at 200 %
- **THEN** the title and the description of the question show the whole name and neither the page nor the dialog scrolls horizontally

## REMOVED Requirements

### Requirement: Alert after deleting a section
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Alert after a confirmed deletion of a section".

### Requirement: Delete a section
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a section".

### Requirement: Failed load of the members text
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Members text that does not load".

### Requirement: Report of a withdrawn section deletion
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a section". "Back" reports nothing.

### Requirement: Notice while a section is deleted
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before deleting a section".

### Requirement: Variants of the notice while a section is deleted
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Unsaved ticks in the question of deleting a section".
