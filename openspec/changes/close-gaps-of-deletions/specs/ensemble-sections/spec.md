## ADDED Requirements

### Requirement: Back after deleting a section
After the deletion of a section the list of sections SHALL take the place of the form of the section in the history of the browser, so "Back" never opens the form of the deleted section. A save of the form SHALL keep adding the list to the history as before.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering list, then the list of sections, then the form of Alt, deletes the section and goes back in the browser from the list of sections that opens
- **THEN** the list of sections the organizer came from opens, the form of Alt does not, and going back once more opens the gathering list

### Requirement: Long name in the texts of deleting a section
The warning of the withdraw period and the message after a withdrawal of the deletion of a section SHALL wrap a name without spaces inside the page, as its sentence of consequence does.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete section" on the form of a section whose name has 100 characters without spaces, shown at 390 px with text at 200 %, and then "Withdraw deletion"
- **THEN** the warning and then the message "<name> stays." show the whole name inside the page, each carries the class `wrap-anywhere`, and the page scrolls only vertically
