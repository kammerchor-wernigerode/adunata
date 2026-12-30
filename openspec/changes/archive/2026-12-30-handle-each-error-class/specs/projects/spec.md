# Spec Delta

## ADDED Requirements

### Requirement: Form of a gathering left before its answer
A form of a gathering that the organizer left while it waits SHALL send no save and no check of the join and SHALL open no page. Leaving starts with the navigation away from the form, also while the next page still loads. A navigation that goes back to the form before the next page opened SHALL not count as leaving. A press of a save button while the next page loads SHALL send nothing. This SHALL hold for every wait of the form and of the step "Check the change".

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

## MODIFIED Requirements

### Requirement: Address of the form of a project
The form SHALL live at `/projects/new` for a new project and at `/projects/<id>/edit` for an existing one, in the narrow column. The address of a deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it. When the project is deleted while its form is open, the form SHALL stay with its input.

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/edit` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Saved after a deletion elsewhere
- **WHEN** another organizer deletes the project Weihnachtsoratorium while its form is open and the organizer presses "Save"
- **THEN** the form keeps every value and shows "This project no longer exists." with the link "To the gatherings"

### Requirement: Unknown project and failed load of the page of a project
A deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it. A failed load of the page SHALL show the error of the route.

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

### Requirement: Create a gathering from a project
"Create gathering" on the page of a project SHALL open the form of a new gathering with this project ticked. That form SHALL never send a save that leaves out this project, unless the organizer removed its tick, the first list of projects does not hold it or the server refused it as deleted.

#### Scenario: Create from the project
- **WHEN** an organizer chooses "Create gathering" on the page of the project Weihnachtsoratorium
- **THEN** the form of a new gathering opens with Weihnachtsoratorium ticked

#### Scenario: Removed tick
- **WHEN** the organizer removes the tick of Sommer in a form opened from the page of Sommer and presses "Save"
- **THEN** the form stores the gathering in no project and opens the page of the gathering

#### Scenario: Form without a project of origin
- **WHEN** an organizer opens the form of a new gathering from the list of gatherings and presses "Save" while `GET /api/projects` loads again and has not answered or has failed
- **THEN** the form sends `POST /api/gatherings` without waiting and opens the page of the gathering

#### Scenario: Awaited list without the project of origin
- **WHEN** an organizer opens `/gatherings/new?project=7`, the list of projects does not hold the project with the id 7, and the organizer enters the title "Probe" and presses "Save"
- **THEN** the form sends one `POST /api/gatherings` whose `projectIds` are `[]` and opens the page of the stored gathering

### Requirement: Cancel in the form of a gathering from a project
"Cancel" in a form opened from the page of a project SHALL open the page of the project. Once the server refused the project of origin as deleted or the first list of projects does not hold it, "Cancel" SHALL open the list of gatherings.

#### Scenario: Cancel returns to the project
- **WHEN** an organizer presses "Cancel" in a form opened from the page of a project
- **THEN** the page of the project opens

#### Scenario: Cancel while the list of projects fails
- **WHEN** `GET /api/projects` failed again while the form was open and the organizer presses "Cancel" in a form opened from the page of the project with the id 7
- **THEN** the address `/projects/7` opens

#### Scenario: Cancel after the project of origin was deleted
- **WHEN** an organizer opens the form from the page of the project Sommer, the server answers "Save" that Sommer no longer exists and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

#### Scenario: Cancel when the first list of projects lacks the project of origin
- **WHEN** an organizer opens the form from the page of the project with the id 7, the first list of projects does not hold it and the organizer presses "Cancel"
- **THEN** the list of gatherings opens

### Requirement: Page "Set line-up"
The page SHALL live at `/projects/<id>/line-up` in the whole frame. It SHALL add members to the line-up and take members out of it. Its browser tab and its heading `h1` SHALL read "Line-up of {name}", in German "Mitwirkende im Projekt {name}". A deleted or unknown project SHALL show the page for a missing record, as `user-interface` describes it, and a failed load SHALL show the error of the route.

#### Scenario: Open the page
- **WHEN** an organizer chooses "Set line-up" on the page of the project Weihnachtsoratorium
- **THEN** the page "Line-up of Weihnachtsoratorium" opens with the browser tab of the same name, the search field, the choice "Show" with "All" chosen, every member of the line-up ticked and no other row ticked

#### Scenario: Width on a wide screen
- **WHEN** an organizer opens the page "Set line-up" on a screen 1920 px wide
- **THEN** the content uses the whole frame of the organizer area

#### Scenario: Unknown project
- **WHEN** an organizer opens `/projects/<id>/line-up` for an id that no project has
- **THEN** the page reads "Perhaps the project was deleted." and the address stays

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

### Requirement: Cards save on their own
Each card SHALL save on its own with its own "Save response". Several cards SHALL be open at once. A card SHALL keep its entries when another card saves.

#### Scenario: Two open cards
- **WHEN** a member chooses Yes and enters a comment on the first card and then saves No on the second
- **THEN** the first card still shows Yes and the comment and nothing of it is saved

#### Scenario: Reload fails after a save
- **WHEN** a member enters a comment on the first card, saves the second and the page then fails to load again
- **THEN** every card stays with the comment on the first card and a warning above the first section says "Adunata did not answer. You see the last state." with "Try again"

#### Scenario: Warning below an open card
- **WHEN** that warning stands and the form of the first card is open
- **THEN** the same text stands below "Save response" of that card as an `Alert` of the kind warning without a button and without a live role

### Requirement: Access to the page of one member
For a member who is neither in the line-up of the project nor asked for it, and for a deleted or unknown project, the address SHALL show the page for a missing record, as `user-interface` describes it. A failed load SHALL show the error of the route. Every route the page reads or writes SHALL need an organizer session and SHALL answer with status 401 without one.

#### Scenario: Member outside the line-up
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member who is neither in the line-up of that project nor asked for it
- **THEN** the page reads "Perhaps the member no longer takes part." with the link "To the project"

#### Scenario: Asked member
- **WHEN** an organizer opens `/projects/<id>/members/<memberId>` for a member asked for that project
- **THEN** the page of the member opens

#### Scenario: Unknown project
- **WHEN** an organizer opens the page for a project id that no project has
- **THEN** the page reads "Perhaps the project was deleted." with the link "To the gatherings"

#### Scenario: Failed load
- **WHEN** the server answers the load of the page with status 500
- **THEN** the page shows the error of the route

#### Scenario: No organizer session
- **WHEN** a request for the data of a member in a project comes without a valid organizer session
- **THEN** Adunata answers with status 401

### Requirement: Failed action in the section "Link to the project"
A failed action of the section "Link to the project" SHALL show the text that "Text of a failed action" of `user-interface` gives as an `Alert` of the kind error in a region with `role="alert"`. After an action of the section that the server answers with status 404 the page SHALL stay open with that text and SHALL not read the member again, because that read would replace the page with the one for a missing record before anyone reads the reason.

#### Scenario: Member left the project meanwhile
- **WHEN** an organizer presses "Revoke link" on the page of the asked member Mia Zander and the server answers with status 404
- **THEN** the page stays open with the text that "Something that no longer exists" of `user-interface` gives and does not read the member again

### Requirement: Reading the member again after a failed "Stop asking"
After a failed "Stop asking" the page SHALL read the member again. When that read answers with status 404, the page and the question SHALL stay open with "{name} no longer belongs to this project.", in German "{name} gehört nicht mehr zu diesem Projekt.", or with "This project no longer exists." when the project is gone too. When that read shows that the member joined the line-up meanwhile, the question SHALL close and the page SHALL show the view of a member of the line-up without an error, with the focus on the main heading.

#### Scenario: Member left the project meanwhile
- **WHEN** Mia Zander no longer belongs to the project when an organizer confirms the question of "Stop asking", so the server answers the action and the read with status 404
- **THEN** the page and the question stay open with "Mia Zander no longer belongs to this project."

#### Scenario: Member joined the line-up meanwhile
- **WHEN** Mia joins the line-up through her link while the question of "Stop asking" is open, and the organizer confirms, so the server answers with status 404
- **THEN** the question closes and the page shows the view of a member of the line-up with "Remove from the line-up" and "in the line-up" below the heading, shows no error and has the focus on the main heading

#### Scenario: Project deleted meanwhile
- **WHEN** another organizer deleted the project when an organizer confirms the question of "Stop asking"
- **THEN** the page and the question stay open with "This project no longer exists." and the link "To the gatherings"

### Requirement: Back after deleting a project
After the deletion of a project the gathering list SHALL take the place of the form of the project in the history of the browser, so "Back" never opens the form of the deleted project. When "Back" reaches the page of the deleted project that stood before the form, the page for a missing record SHALL show, not the project from data loaded before.

#### Scenario: Back from the gathering list
- **WHEN** an organizer opens the gathering list, then the form of the project Weihnachtsoratorium directly, deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the gathering list the organizer came from opens, no request `GET /api/projects/{id}` for the deleted project goes out after the deletion and no error page appears

#### Scenario: Back to the page of the deleted project
- **WHEN** an organizer opens the page of the project Weihnachtsoratorium, then "Edit project", deletes the project and goes back in the browser from the gathering list that opens
- **THEN** the form of the project does not open and the page reads "Perhaps the project was deleted." with the link "To the gatherings"

### Requirement: Outcome of a confirmed removal from the line-up
After the confirmation of the question, Adunata SHALL take the member out of the line-up and open the page of the project with "{name} was removed from the line-up.", in German "{name} ist aus den Mitwirkenden genommen.", as an `Alert` of the kind success with `data-arrival-focus`. When the member left the line-up meanwhile, the page of the project SHALL open without that alert.

#### Scenario: Confirm
- **WHEN** an organizer presses "Remove from the line-up" on the page of Clara Grün and confirms the question
- **THEN** Clara is out of the line-up and the page of the project opens with the focus on "Clara Grün was removed from the line-up."

#### Scenario: Member left while the question is open
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the page of Clara loads again
- **THEN** no request to remove goes out and the page reads "Perhaps the member no longer takes part." in place of the page with the question

#### Scenario: Member left meanwhile
- **WHEN** another organizer takes Clara Grün out of the line-up while the question is open and the organizer confirms it
- **THEN** the page of the project opens without "Clara Grün was removed from the line-up."

## REMOVED Requirements

### Requirement: Form of a gathering left during a wait
**Reason**: One of its scenarios describes a save that waits for the list of projects, which no longer happens.
**Migration**: The added requirement "Form of a gathering left before its answer" holds the same rule and every other scenario.

### Requirement: Save while the list of projects loads
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: The requirement "Data of the form of a gathering" of `gatherings` says what shows when the list fails.

### Requirement: Save without a usable list of projects
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: The requirement "Data of the form of a gathering" of `gatherings` says what shows when the list fails.

### Requirement: List of projects fails while the form of a gathering is left
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: The requirement "Data of the form of a gathering" of `gatherings` says what shows when the list fails.

### Requirement: No new load of projects while the form of a gathering is left
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: The requirement "Data of the form of a gathering" of `gatherings` says what shows when the list fails.

### Requirement: Focus after a save without a usable list of projects
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: The requirement "Data of the form of a gathering" of `gatherings` says what shows when the list fails. "Focus after a failed save of a gathering" of `gatherings` still holds for every failed save.

### Requirement: Session ending while a save waits for the list of projects
**Reason**: The list of projects is part of the form of a gathering, so the form opens only once the list is there and no save waits for it.
**Migration**: A save after the end of the session follows "Failure after the session ended" of `user-interface`.
