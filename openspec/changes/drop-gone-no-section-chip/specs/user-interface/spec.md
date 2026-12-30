# Spec Delta

## MODIFIED Requirements

### Requirement: Dialog "Menu" that stays open
A page that loads its data again without a navigation SHALL leave the dialog "Menu", in German "Menü", open. So SHALL a page that changes only the search parameters of its address in the same entry of the history without a choice of the organizer, and the choice of a language. The focus SHALL stay where it is in the dialog.

#### Scenario: Page loads again behind the dialog
- **WHEN** an organizer chooses "Try again" on a page that failed to load and opens the dialog before the answer arrives
- **THEN** the page shows its content and the dialog stays open

#### Scenario: Language whose texts still load
- **WHEN** an organizer chooses "Deutsch" in the dialog and the German texts take a while to load
- **THEN** the dialog stays open, the trigger of the account menu keeps the focus, and the texts turn German once they have loaded

#### Scenario: Page cleans its address behind the dialog
- **WHEN** the dialog is open on `/members?sections=none`, the list of members reloads and no member without a section is left
- **THEN** the address becomes `/members`, the dialog stays open and the focus stays where it was in the dialog
