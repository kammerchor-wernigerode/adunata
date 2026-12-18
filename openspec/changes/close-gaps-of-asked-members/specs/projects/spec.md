## ADDED Requirements

### Requirement: History after sending the invitation to a project
When the send succeeds, the invite page SHALL go back in the history only while its step "Check" is still the current page at the moment the server answers. While its step "Choice" is the current page then, it SHALL clear the ticks of that entry and open the page of the project as a new entry. While another page is current, also a step of another invitation, it SHALL open the page of the project as a new entry and change no other entry.

#### Scenario: Back of the browser while sending
- **WHEN** an organizer opens the page of the project, presses "Invite members", ticks Mia and Ben, presses "Continue", presses "Send 2 invitations" and presses "Back" of the browser before the server answers with status 201
- **THEN** the page of the project opens with "2 members invited.", going back once shows the step "Choice" with neither Mia nor Ben ticked, and going back once more shows the page of the project that was open before "Invite members"

#### Scenario: Another page while sending
- **WHEN** an organizer presses "Send 2 invitations" and, before the server answers with status 201, goes back in the history past the invite page to the page of the project
- **THEN** the page of the project shows "2 members invited." in a success alert that has the focus and the entries of the history before it are the same as before the send, and going back once shows the page of the project that was open before without the alert

#### Scenario: Another invitation while sending
- **WHEN** an organizer presses "Send 2 invitations", goes back in the history past the invite page to the page of the project, presses "Invite members" and ticks Lea before the server answers with status 201
- **THEN** the page of the project opens with "2 members invited.", and going back once shows the step "Choice" with Lea still ticked

### Requirement: Steps of a sent invitation to a project in the history
An entry of the steps "Choice" and "Check" of a sent invitation to a project that the history shows again after the send SHALL show the step "Choice" without ticks.

#### Scenario: Back to the steps after a send that ended on another page
- **WHEN** an organizer presses "Send 2 invitations" from the step "Check" reached through "Continue", opens another page before the server answers with status 201 and then goes back from the page of the project past that other page
- **THEN** both the entry of the step "Check" and the entry of the step "Choice" show the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Reload after a send that ended on another page
- **WHEN** an organizer presses "Send 2 invitations" from the step "Check" reached through "Continue", opens another page before the server answers with status 201, reloads the page of the project and then goes back past that other page
- **THEN** the entry of the step "Check" shows the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Choice changed after "Continue"
- **WHEN** an organizer ticks Mia, presses "Continue", presses "Back to the choice", ticks Ben, goes forward in the history to the step "Check" and presses "Send invitation", and the going back after the answer with status 201 does nothing
- **THEN** the page of the project shows "One member invited.", and going back once shows the step "Choice" with neither Mia nor Ben ticked

#### Scenario: Going back lands after the wait
- **WHEN** an organizer sends the invitation to 2 chosen members from the step "Check" reached through "Continue", the server answers with status 201 and the going back in the history lands only after the page has stopped waiting for it
- **THEN** the page of the project shows "2 members invited.", and the step "Choice" the going back lands on shows neither Mia nor Ben ticked

### Requirement: Outcome of the cleanup after sending the invitation to a project
The cleanup of the history after a successful send SHALL never turn the send into a failure. When going back to the step "Choice" brings no change of the history, for example with no entry behind, the page of the project SHALL still open with the success alert, and "Send" SHALL never stay disabled after the send.

#### Scenario: Going back brings no change of the history
- **WHEN** an organizer sends the invitation to 2 chosen members from the step "Check" reached through "Continue", the server answers with status 201 and going back in the history does nothing
- **THEN** the page of the project opens with "2 members invited." and the page never shows "The invitations were not sent. Try again."

## MODIFIED Requirements

### Requirement: Reading the member again after "Add to the line-up"
After the action "Add to the line-up" the page SHALL read the member again on every path, also when the check whether the member stands in the line-up fails or throws, so the page shows the view the member has then. Until that read ends, "Add to the line-up" and "Stop asking" SHALL stay disabled. Once it ends, also when it fails or throws, both SHALL be usable again.

#### Scenario: Check after the save fails
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander, the server saves the line-up, answers the first read of the member afterwards with status 500 and the next read with Mia in the line-up
- **THEN** the page shows "Something went wrong. Try again." in its region with `role="alert"` and then "in the line-up" below the heading and the section "Line-up" of a member of the line-up, without a reload

#### Scenario: Check after the save throws
- **WHEN** the first read of the member after the save fails with a network error and the next read returns Mia in the line-up
- **THEN** the page shows "Something went wrong. Try again." and then the view of a member of the line-up, without a reload

#### Scenario: Buttons disabled while the member is read again
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action has not ended yet
- **THEN** "Add to the line-up" and "Stop asking" are disabled

#### Scenario: Buttons usable after a failed read
- **WHEN** an organizer presses "Add to the line-up" on the page of Mia Zander and the read of the member after the action rejects
- **THEN** "Add to the line-up" and "Stop asking" are enabled again without a reload

### Requirement: Section "Asked" while the line-up of the page of a project loads
While the line-up fails to load the section "Asked" SHALL stay folded. Once the line-up has loaded empty, also after a failed first load and "Try again", the section SHALL open, unless the organizer opened or folded it by hand before. A line-up held from an earlier load SHALL count only once its new load has answered. Once open this way, it SHALL stay open when the line-up gains a member later.

#### Scenario: Folded while the line-up fails to load
- **WHEN** the server answers the line-up with status 500 and the project has 18 active asked members and a gathering that takes responses
- **THEN** the trigger "Asked (18)" has `aria-expanded="false"`, and pressing it shows the 18 names and the button "Invite again"

#### Scenario: Opens after "Try again" brings an empty line-up
- **WHEN** the server first answers the line-up with status 500 and, after "Try again" in the section "Line-up", with an empty line-up, and the project has one asked member
- **THEN** the trigger "Asked (1)" first has `aria-expanded="false"` and then `aria-expanded="true"` with the name of the asked member visible

#### Scenario: Choice by hand stays
- **WHEN** the line-up fails to load, the organizer opens the section "Asked" by hand and folds it again, and "Try again" then brings an empty line-up
- **THEN** the trigger keeps `aria-expanded="false"`

#### Scenario: Stays open when the line-up gains a member
- **WHEN** the section "Asked" is open because the line-up loaded empty, and the line-up loads again with one member
- **THEN** the trigger keeps `aria-expanded="true"`

#### Scenario: Folded while a cached empty line-up loads again
- **WHEN** an organizer opens the page of a project with one asked member while an empty line-up of the project is held from an earlier load and the line-up loads again, and the server answers that load with one member
- **THEN** the trigger "Asked (1)" has `aria-expanded="false"` while the load runs and after it

### Requirement: Error of the section "Asked" on the page of a project
When the asked members cannot load once the line-up and the sections have loaded, the page SHALL show the section "Asked" with the heading `h2` "Asked", in German "Angefragt", without a count and without a trigger, and below it `error-unexpected` with a button "Try again" that loads them again, as the section "Line-up" shows its error. While the line-up or the sections have no data, the section "Asked" SHALL show nothing.

#### Scenario: Asked members fail to load
- **WHEN** the server answers the list of asked members with status 500 and then, after "Try again", with the asked member Mia Zander
- **THEN** the section "Asked" first shows the heading "Asked" and below it "Something went wrong. Try again." with the button "Try again", and then the trigger "Asked (1)" and the name "Mia Zander"

#### Scenario: Nothing while the sections load
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and the sections have not answered yet
- **THEN** the page shows no heading "Asked" and no "Something went wrong. Try again."

### Requirement: Error of the sections "Asked" and "Line-up" together on the page of a project
When the asked members cannot load while the section "Line-up" shows its error, because the line-up or the sections cannot load, the page SHALL show one alert with one "Try again" in the section "Line-up", SHALL leave the section "Asked" out, and "Try again" SHALL load the failed lists and the asked members again. The page SHALL never show two alerts for one failed load, not even for a moment.

#### Scenario: Asked members and line-up fail to load
- **WHEN** the server answers the list of asked members and the line-up with status 500 and then, after "Try again", with one asked member and an empty line-up
- **THEN** the page first shows exactly one "Something went wrong. Try again." and one button "Try again", both in the section "Line-up", and no heading "Asked", and then the empty line-up and the open trigger "Asked (1)"

#### Scenario: Asked members and sections fail to load
- **WHEN** the line-up loads and the server answers the list of asked members and the sections with status 500
- **THEN** the page shows exactly one "Something went wrong. Try again." and one button "Try again", both in the section "Line-up", and no heading "Asked"

#### Scenario: Sections fail after the asked members
- **WHEN** the line-up loads, the server answers the list of asked members with status 500 and only then answers the sections with status 500
- **THEN** at no moment does the page show more than one "Something went wrong. Try again.", and in the end the one alert stands in the section "Line-up"

#### Scenario: "Try again" after the asked members and the sections failed
- **WHEN** the line-up loads empty, the server answers the list of asked members and the sections with status 500 and then, after "Try again" in the section "Line-up", with one asked member and the sections
- **THEN** the page shows the section "Line-up" without an alert and the open trigger "Asked (1)"
