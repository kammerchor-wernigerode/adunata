## MODIFIED Requirements

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. That form SHALL never send a save that leaves out this project, unless the organizer removed its tick, the first list of projects does not hold it or the server refused it as deleted. While the list of projects loads, "Save" and "Save & add another" SHALL wait for it and then send this project ticked. When no usable list of projects came, because its load failed, paused offline or was cancelled, they SHALL send nothing, SHALL show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", in the alert region below the buttons, SHALL keep every value and SHALL load the list again. When the session ended while they wait, they SHALL send nothing and the sign-in page SHALL open. "Save" SHALL open the page of the project only when the gathering the server stored lies in this project, otherwise the page of the gathering. The page of the project SHALL show the notice of `gathering-saved`, such as "Probe, Sat, December 5, 2026 saved.", as a success alert with `data-arrival-focus`. While members stand at the new gathering, the notice SHALL go on with "3 members of the line-up stand at it, not notified yet.", in German "3 Mitwirkende stehen daran, noch nicht benachrichtigt.", with the number of its invitations. "Cancel" in that form SHALL open the page of the project, also while the list of projects loads and after it failed to load. While a save waits for the list, every button of the form SHALL stay disabled, as during any save. Once the server refused this project as deleted or the first list of projects does not hold it, "Cancel" SHALL open the list of gatherings. A form without a project of origin SHALL save without waiting for the list of projects.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Return after saving
- **WHEN** the organizer saves that gathering with the title "Probe" on 5 December 2026 while the line-up is empty
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved." and lists the gathering under "Upcoming"

#### Scenario: Return after saving with a line-up
- **WHEN** the organizer saves that gathering while the line-up holds 3 active members
- **THEN** the page of Weihnachtsoratorium opens with the focus on "Probe, Sat, December 5, 2026 saved. 3 members of the line-up stand at it, not notified yet."

#### Scenario: Save before the list of projects has loaded
- **WHEN** an organizer opens the form from the page of the project Sommer, enters the title "Probe" and presses "Save" while `GET /api/projects` has not answered yet, and the list then arrives holding Sommer
- **THEN** the form sends exactly one `POST /api/gatherings` whose `projectIds` hold the id of Sommer, and only after the list arrived

#### Scenario: Save and add another before the list of projects has loaded
- **WHEN** the organizer presses "Save & add another" instead while `GET /api/projects` has not answered yet, and the list then arrives holding Sommer
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` hold the id of Sommer and stays open with Sommer ticked

#### Scenario: Save after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save"
- **THEN** the form sends no `POST /api/gatherings`, shows "Something went wrong. Try again." in the alert region below the buttons, keeps "Probe" as the title and stays at the address of the form

#### Scenario: Save and add another after the list of projects failed to load
- **WHEN** an organizer opens the form from the page of the project Sommer, `GET /api/projects` fails, and the organizer enters the title "Probe" and presses "Save & add another"
- **THEN** the form sends no `POST /api/gatherings`, shows "Something went wrong. Try again.", keeps "Probe" as the title and stays at the address of the form

#### Scenario: Save while the list of projects waits for the network
- **WHEN** an organizer opens the form from the page of the project Sommer, the load of the list of projects is paused because the browser is offline, and the organizer presses "Save"
- **THEN** the form sends no `POST /api/gatherings` and shows "Something went wrong. Try again."

#### Scenario: Session ends while the save waits for the list of projects
- **WHEN** an organizer presses "Save" in a form opened from the page of the project Sommer while `GET /api/projects` has not answered yet, and it then answers 401
- **THEN** the form sends no `POST /api/gatherings` and the sign-in page opens

#### Scenario: Save again after the list of projects loads
- **WHEN** the organizer of the scenario "Save after the list of projects failed to load" presses "Save" again once `GET /api/projects` answers with a list holding Sommer
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` hold the id of Sommer and opens the page of Sommer

#### Scenario: Removed tick
- **WHEN** the organizer removes the tick of Sommer in a form opened from the page of Sommer and presses "Save"
- **THEN** the form stores the gathering in no project and opens the page of the gathering

#### Scenario: Stored outside the project
- **WHEN** the organizer presses "Save" in a form opened from the page of Sommer with Sommer ticked and the server answers with a stored gathering whose `projectIds` do not hold Sommer
- **THEN** the page of the gathering opens and the page of Sommer does not

#### Scenario: Form without a project of origin
- **WHEN** an organizer opens the form of a new gathering from the list of gatherings and presses "Save" while `GET /api/projects` has not answered or has failed
- **THEN** the form sends `POST /api/gatherings` without waiting and opens the page of the gathering

#### Scenario: Cancel returns to the project
- **WHEN** the organizer presses "Cancel" in that form
- **THEN** the page of the project opens

#### Scenario: Cancel while the list of projects fails
- **WHEN** `GET /api/projects` failed and the organizer presses "Cancel" in a form opened from the page of the project with the id 7
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel after the project of origin was deleted
- **WHEN** an organizer opens the form from the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

#### Scenario: Cancel when the first list of projects lacks the project of origin
- **WHEN** an organizer opens the form from the page of the project with the id 7, the first list of projects does not hold it and the organizer presses "Cancel"
- **THEN** the list of gatherings opens
