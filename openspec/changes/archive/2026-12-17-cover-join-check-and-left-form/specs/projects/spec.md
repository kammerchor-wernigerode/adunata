## MODIFIED Requirements

### Requirement: Save without a usable list of projects
When no usable list of projects came, because its load failed, paused offline or was cancelled, "Save" and "Save & add another" SHALL send nothing, SHALL show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region below the buttons, SHALL keep every value and SHALL load the list again. When the organizer left the form before the list came, the form SHALL show no alert, neither while it is left nor after the organizer comes back, and SHALL not load the list again until the organizer comes back to the form. This failed list is the one answer that "Return to a form left during a wait" does not show on return. "Form of a gathering left during a wait" says when the form counts as left and that it sends nothing then.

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

#### Scenario: List of projects fails while the form is left
- **WHEN** an organizer opens `/gatherings/new?project=7`, the first `GET /api/projects` fails, the organizer enters the title "Probe", presses "Save" while the next `GET /api/projects` has not answered yet, chooses "Gatherings" in the header while the list of gatherings has not answered yet, `GET /api/projects` then fails and the organizer goes back before the list of gatherings opened
- **THEN** no `POST /api/gatherings` went out, no further `GET /api/projects` went out before the organizer went back, and both while the form is left after `GET /api/projects` failed and after the organizer went back the form shows no "Something went wrong. Try again." and "Probe" is still the title
