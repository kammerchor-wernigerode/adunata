## ADDED Requirements

### Requirement: Back after deleting a member
After the deletion of a member the member list SHALL take the place of the form of the member in the history of the browser, so "Back" never opens the form of the deleted member. A save of the form SHALL keep adding the member list to the history as before.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering list, then the member list, then the form of Anna Bergmann, deletes her and goes back in the browser from the member list that opens
- **THEN** the member list the organizer came from opens, the form of Anna Bergmann does not, and going back once more opens the gathering list

### Requirement: Long name in the texts of deleting a member
The sentence of consequence, the warning of the withdraw period and the message after a withdrawal of the deletion of a member SHALL wrap a name without spaces inside the page.

#### Scenario: Name of 100 characters
- **WHEN** an organizer presses "Delete member" on the form of a member whose last name has 100 characters without spaces, shown at 390 px with text at 200 %, and then "Withdraw deletion"
- **THEN** the sentence of consequence, the warning and then the message "<name> stays." show the whole name inside the page, each carries the class `wrap-anywhere`, and the page scrolls only vertically
