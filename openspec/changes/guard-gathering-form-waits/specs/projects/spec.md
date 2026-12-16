## MODIFIED Requirements

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. That form SHALL never send a save that leaves out this project, unless the organizer removed its tick, the first list of projects does not hold it or the server refused it as deleted. A form without a project of origin SHALL save without waiting for the list of projects.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Removed tick
- **WHEN** the organizer removes the tick of Sommer in a form opened from the page of Sommer and presses "Save"
- **THEN** the form stores the gathering in no project and opens the page of the gathering

#### Scenario: Form without a project of origin
- **WHEN** an organizer opens the form of a new gathering from the list of gatherings and presses "Save" while `GET /api/projects` has not answered or has failed
- **THEN** the form sends `POST /api/gatherings` without waiting and opens the page of the gathering

#### Scenario: Awaited list without the project of origin
- **WHEN** an organizer opens `/gatherings/new?project=7`, enters the title "Probe" and presses "Save" while `GET /api/projects` has not answered yet, and the list then arrives without the project with the id 7
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` are `[]` and opens the page of the stored gathering

### Requirement: Save while the list of projects loads or fails
While the list of projects loads, "Save" and "Save & add another" SHALL wait for it and then send the project of origin ticked. When no usable list of projects came, because its load failed, paused offline or was cancelled, they SHALL send nothing, SHALL show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region below the buttons, SHALL keep every value and SHALL load the list again. The focus SHALL then lie on the pressed button, and a failure that repeats SHALL show anew, as "Focus after a failed save of a gathering" and "Alert region cleared by each press" of `gatherings` describe.

#### Scenario: Save before the list of projects has loaded
- **WHEN** an organizer opens the form from the page of the project Sommer, enters the title "Probe" and presses "Save" while `GET /api/projects` has not answered yet, and the list then arrives holding Sommer
- **THEN** the form sends exactly one `POST /api/gatherings` whose `projectIds` hold the id of Sommer, and only after the list arrived

#### Scenario: Save and add another before the list of projects has loaded
- **WHEN** the organizer presses "Save & add another" instead while `GET /api/projects` has not answered yet, and the list then arrives holding Sommer
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` hold the id of Sommer and stays open with Sommer ticked

#### Scenario: Save after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save"
- **THEN** the form sends no `POST /api/gatherings`, shows "Something went wrong. Try again." in the alert region below the buttons, keeps "Probe" as the title, stays at the address of the form and "Save" has the focus once it is enabled again

#### Scenario: Save and add another after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save & add another"
- **THEN** the form sends no `POST /api/gatherings`, shows "Something went wrong. Try again.", keeps "Probe" as the title, stays at the address of the form and "Save & add another" has the focus once it is enabled again

#### Scenario: Save while the list of projects waits for the network
- **WHEN** an organizer opens the form from the page of the project Sommer, the load of the list of projects is paused because the browser is offline, and the organizer presses "Save"
- **THEN** the form sends no `POST /api/gatherings`, shows "Something went wrong. Try again." and "Save" has the focus once it is enabled again

#### Scenario: Save again after the list of projects loads
- **WHEN** the organizer of the scenario "Save after the list of projects failed to load" presses "Save" again once `GET /api/projects` answers with a list holding Sommer
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` hold the id of Sommer and opens the page of Sommer

#### Scenario: List of projects fails twice in a row
- **WHEN** the organizer of the scenario "Save after the list of projects failed to load" presses "Save" again after the list failed to load again
- **THEN** the form sends no `POST /api/gatherings`, and the alert region shows "Something went wrong. Try again." as a new element that replaced the alert of the first press

### Requirement: Session ending while a save waits for the list of projects
When the session ended while "Save" and "Save & add another" wait, they SHALL send nothing and the sign-in page SHALL open. While a save waits for the list, every button and field of the form except "Cancel" SHALL stay disabled, as during any save. "Cancel" SHALL stay enabled during this wait and SHALL be disabled, as every other button, once the form sends the save.

#### Scenario: Session ends while the save waits for the list of projects
- **WHEN** an organizer presses "Save" in a form opened from the page of the project Sommer while `GET /api/projects` has not answered yet, and it then answers 401
- **THEN** the form sends no `POST /api/gatherings` and the sign-in page opens

#### Scenario: Buttons disabled while the save waits for the list of projects
- **WHEN** an organizer presses "Save" in a form opened from the page of the project Sommer while `GET /api/projects` has not answered yet
- **THEN** every button of the form except "Cancel" stays disabled until the save ends, as during any save, and "Cancel" stays enabled until the list arrives

### Requirement: Cancel in the form of a gathering from a project
"Cancel" in a form opened from the page of a project SHALL open the page of the project, also while the list of projects loads, while a save waits for it and after it failed to load. Once the server refused the project of origin as deleted or the first list of projects does not hold it, "Cancel" SHALL open the list of gatherings.

#### Scenario: Cancel returns to the project
- **WHEN** an organizer presses "Cancel" in a form opened from the page of a project
- **THEN** the page of the project opens

#### Scenario: Cancel while the list of projects fails
- **WHEN** `GET /api/projects` failed and the organizer presses "Cancel" in a form opened from the page of the project with the id 7
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel while a save waits for the list of projects
- **WHEN** an organizer opens `/gatherings/new?project=7`, enters the title "Probe", presses "Save" while `GET /api/projects` has not answered yet, presses "Cancel", and the list then arrives holding the project with the id 7
- **THEN** the address `/projects/7` opens, the form sends no `POST /api/gatherings` and the address stays `/projects/7`

#### Scenario: Cancel after the project of origin was deleted
- **WHEN** an organizer opens the form from the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

#### Scenario: Cancel when the first list of projects lacks the project of origin
- **WHEN** an organizer opens the form from the page of the project with the id 7, the first list of projects does not hold it and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

## ADDED Requirements

### Requirement: Form of a gathering left during a wait
A form of a gathering that the organizer left while it waits SHALL send no save and no check of the join and SHALL open no page. Leaving starts with the navigation away from the form, also while the next page still loads. A navigation that goes back to the form before the next page opened SHALL not count as leaving. A press of a save button while the next page loads SHALL send nothing. This SHALL hold for every wait of the form and of the step "Check the change".

#### Scenario: Left while the save waits for the list of projects
- **WHEN** an organizer opens `/gatherings/new?project=7`, enters the title "Probe", presses "Save" while `GET /api/projects` has not answered yet, chooses "Gatherings" in the header, and the list then arrives holding the project with the id 7
- **THEN** no `POST /api/gatherings` goes out and the address stays `/gatherings`

#### Scenario: Save pressed while the next page loads
- **WHEN** an organizer fills in the form of a new gathering, chooses "Gatherings" in the header and presses "Save" while the list of gatherings has not answered yet
- **THEN** no `POST /api/gatherings` goes out and the address becomes `/gatherings`

#### Scenario: Back before the next page opened
- **WHEN** an organizer fills in the form of a new gathering, chooses "Gatherings" in the header, goes back while the list of gatherings has not answered yet and then presses "Save & add another"
- **THEN** the form saves the gathering and names it as saved

#### Scenario: Left while a save is on its way
- **WHEN** an organizer presses "Save" in the form of a new gathering, chooses "Gatherings" in the header while `POST /api/gatherings` has not answered yet, and the server then answers 201
- **THEN** the address stays `/gatherings` and the page of the gathering does not open

#### Scenario: Left while the step "Check the change" opens
- **WHEN** an organizer ticks Weihnachtsoratorium in the form of a gathering with invited members and chooses "Save", chooses "Gatherings" in the header while the check of the join has not answered yet, and the check then answers that the join changes nothing for any member
- **THEN** no `PUT /api/gatherings/{id}` goes out and the address stays `/gatherings`

#### Scenario: Left while the step "Check the change" saves
- **WHEN** an organizer chooses "Save and add to the project" in the step, chooses "Gatherings" in the header while the save has not answered yet, and the save then answers 200
- **THEN** the address stays `/gatherings` and the overview of the gathering does not open

#### Scenario: Left while the step "Check the change" loads the check again
- **WHEN** the server refuses the save from the step with `changed`, the organizer chooses "Gatherings" in the header while the new check has not answered yet, and the check then answers
- **THEN** no `PUT /api/gatherings/{id}` and no further check of the join goes out and the address stays `/gatherings`

### Requirement: Failure after the save from the step "Check the change"
When the server took the save from the step "Check the change" with 200 and a later part of that save fails, the step SHALL close and the form SHALL show "Something went wrong. Try again." in its alert region with every value and the focus on "Save". The step SHALL never open again with an enabled "Save and add to the project" for that save, and the form SHALL send exactly one `PUT /api/gatherings/{id}`.

#### Scenario: Failure after the server took the save
- **WHEN** an organizer chooses "Save and add to the project" in the step, the server answers the save with 200 and a step of the form after that answer throws, before the overview of the gathering opens
- **THEN** the step is closed, the form shows "Something went wrong. Try again." in its alert region, "Save" has the focus and the form sent exactly one `PUT /api/gatherings/{id}`

### Requirement: Focus after a failed save from the step "Check the change"
When a save from the step ends and the step stays open with an error in its region with `role="alert"`, the focus SHALL lie on "Save and add to the project" once it is enabled again, never on the body of the page.

#### Scenario: Focus after a failed save from the step
- **WHEN** the server answers the save from the step with status 500
- **THEN** the step stays open, its region with `role="alert"` shows "Something went wrong. Try again." and "Save and add to the project" is enabled and has the focus
