# Spec Delta

## MODIFIED Requirements

### Requirement: Closing the dialog "Menu"
"Close", in German "Schließen", Escape, a press beside the dialog and every navigation SHALL close the dialog. The exception is a page that, while the dialog is open, changes only the search parameters of its address in the same entry of the history without a choice of the organizer. A window that reaches 62rem SHALL close it too. The dialog SHALL also close when a page that was still loading as it opened arrives, even if that page differs only in the search parameters of its address.

#### Scenario: Escape with the account menu open
- **WHEN** an organizer opens the account menu in the dialog and presses Escape twice
- **THEN** the first press closes the account menu alone and the second one the dialog

#### Scenario: Dialog opened again while the chosen page loads
- **WHEN** an organizer chooses "Members" in the dialog on the gathering list, opens the dialog again before the list of members has loaded and the list then loads
- **THEN** the dialog closes and the main heading of the list of members has the focus

#### Scenario: Dialog opened while the list with the chosen chip loads
- **WHEN** an organizer turns on the chip of a section in the list of members, opens the dialog before the list with that chip has loaded and the list then loads
- **THEN** the dialog closes

### Requirement: Dialog "Menu" that stays open
A page that loads its data again without a navigation SHALL leave the dialog "Menu", in German "Menü", open. So SHALL a page that, while the dialog is open, changes only the search parameters of its address in the same entry of the history without a choice of the organizer, and the choice of a language. The focus SHALL stay where it is in the dialog.

#### Scenario: Page loads again behind the dialog
- **WHEN** an organizer chooses "Try again" on a page that failed to load and opens the dialog before the answer arrives
- **THEN** the page shows its content and the dialog stays open

#### Scenario: Language whose texts still load
- **WHEN** an organizer chooses "Deutsch" in the dialog and the German texts take a while to load
- **THEN** the dialog stays open, the trigger of the account menu keeps the focus, and the texts turn German once they have loaded

#### Scenario: Page cleans its address behind the dialog
- **WHEN** the dialog is open on `/members?sections=none`, the list of members reloads and no member without a section is left
- **THEN** the address becomes `/members`, the dialog stays open and the focus stays where it was in the dialog
