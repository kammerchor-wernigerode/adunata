## ADDED Requirements

### Requirement: Back after deleting a project
After the deletion of a project the gathering list SHALL take the place of the form of the project in the history of the browser, so "Back" never opens the form of the deleted project. When "Back" reaches the page of the deleted project that stood before the form, the gathering list SHALL open instead, without the error page.

#### Scenario: Back from the gathering list
- **WHEN** an organizer opens the gathering list, then the form of the project Weihnachtsoratorium directly, deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the gathering list the organizer came from opens, no request `GET /api/projects/{id}` for the deleted project goes out after the deletion and no error page appears

#### Scenario: Back to the page of the deleted project
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium, then "Edit project", deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the form of the project does not open, the gathering list shows and no error page appears

### Requirement: Long name in the texts of deleting a project
The warning of the withdraw period and the message after a withdrawal of the deletion of a project SHALL wrap a name without spaces inside the page.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete project" on the form of a project whose name has 100 characters without spaces, shown at 390 px with text at 200 %, and then "Withdraw deletion"
- **THEN** the warning and then the message "<name> stays." show the whole name inside the page, each carries the class `wrap-anywhere`, and the page scrolls only vertically
