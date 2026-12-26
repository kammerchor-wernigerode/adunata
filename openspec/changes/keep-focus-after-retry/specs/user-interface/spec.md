# Spec Delta

## ADDED Requirements

### Requirement: Focus after a successful retry of a part
When "Try again", in German "Erneut versuchen", in the alert of a part of a page loads everything it asked for, the focus SHALL move to the heading of that part. A part without a heading of its own SHALL use the main heading of the page. The heading SHALL take the focus without being a stop in the Tab order. The focus SHALL not stay on the body of the page.

#### Scenario: Lists with only the main heading
- **WHEN** the list of members, the list of gatherings or the list of sections fails to load and an organizer presses "Try again", which succeeds
- **THEN** the list shows and the main heading, "Members", "Gatherings" or "Sections", in German "Mitglieder", "Treffen" or "Register", has the focus

#### Scenario: Choice of members to invite
- **WHEN** a list of the invite page of a project, and once more of a gathering, fails to load and an organizer presses "Try again", which succeeds
- **THEN** the choice shows and the main heading "Invite members", in German "Mitglieder einladen", has the focus

#### Scenario: Form of a section
- **WHEN** the members fail to load on the page that adds a section, and once more on the page that edits Alto, and an organizer presses "Try again" in the alert of the form, which succeeds
- **THEN** the list "Members" shows and the main heading, "Add section" or "Edit Alto", in German "Register hinzufügen" or "Alto bearbeiten", has the focus

#### Scenario: Deletion of a section
- **WHEN** the members fail to load on the page that edits Alto and an organizer presses "Try again" in the section "Delete section", in German "Register löschen", which succeeds
- **THEN** the section says how many members Alto has and its heading "Delete section" has the focus

#### Scenario: Gatherings and line-up of a project
- **WHEN** the gatherings of a project, and once more its line-up, fail to load and an organizer presses "Try again" in that section, which succeeds
- **THEN** the section shows what loaded and its heading, "Gatherings" or "Line-up ({count})", in German "Treffen" or "Mitwirkende ({count})", has the focus

#### Scenario: Asked members of a project
- **WHEN** only the asked members of a project fail to load, an organizer presses "Try again" in the section "Asked", in German "Angefragt", and the retry returns one asked member
- **THEN** the heading "Asked (1)", in German "Angefragt (1)", stands on the page and has the focus

#### Scenario: Asked members after a lost connection
- **WHEN** the request for the asked members of a project gets no answer at all, an organizer presses "Try again" in the section "Asked" and the retry returns one asked member
- **THEN** the heading "Asked (1)" stands on the page and has the focus

#### Scenario: Heading leaves the Tab order alone
- **WHEN** one of these headings has the focus after a retry
- **THEN** its `tabIndex` is -1

### Requirement: Focus when a retried part has nothing to show
When a part leaves the page after a successful "Try again", in German "Erneut versuchen", because it has nothing to show, the main heading of the page SHALL have the focus.

#### Scenario: Nobody is asked
- **WHEN** only the asked members of a project fail to load, an organizer presses "Try again" in the section "Asked", in German "Angefragt", and the retry returns no asked member
- **THEN** the section "Asked" is gone and the main heading with the name of the project has the focus

### Requirement: Limits of the focus after a retry of a part
The focus SHALL move to the heading only while it is still on "Try again", in German "Erneut versuchen", or on the body of the page.

#### Scenario: Focus moved during the load
- **WHEN** an organizer presses "Try again" in the form of a section, moves the focus to "Save", in German "Speichern", while the members load and the load succeeds
- **THEN** the list "Members", in German "Mitglieder", shows and "Save" still has the focus

### Requirement: Focus after a retry that fails again
When the retry fails again, "Try again", in German "Erneut versuchen", SHALL have the focus, as "Focus after a failed request" describes. When that "Try again" has left the page, the one of the first alert that this retry made appear SHALL have it, and never the one of a part that had failed before or that this retry did not load. An alert that first appears after the retry is over SHALL not take the focus because of that retry.

#### Scenario: Retry fails again
- **WHEN** the list of members fails to load, an organizer presses "Try again" and the load fails again
- **THEN** the alert stands, "Try again" is enabled and has the focus, and the main heading does not have it

#### Scenario: Only the asked members fail again
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up" and only the asked members fail again
- **THEN** "Try again" in the section "Asked", in German "Angefragt", has the focus

#### Scenario: Gatherings fail again beside the asked members
- **WHEN** the gatherings, the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Gatherings", in German "Treffen", and then in the section "Line-up", in German "Mitwirkende", the line-up loads, the gatherings fail again and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Gatherings fail for the first time during the retry
- **WHEN** the line-up and the asked members of a project fail to load while its gatherings still load, an organizer presses "Try again" in the section "Line-up", the gatherings fail, the line-up loads and then the asked members fail again
- **THEN** "Try again" in the section "Asked" has the focus and the one in the section "Gatherings" does not

#### Scenario: Another part fails long after the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up", moves the focus to the main heading, only the asked members fail again and load later, the focus returns to the body of the page and then the gatherings fail to load
- **THEN** the focus stays on the body of the page and "Try again" in the section "Gatherings" does not have it

### Requirement: Focus after a retry whose page was left
When the person has left the page while "Try again", in German "Erneut versuchen", loads, the result SHALL not move the focus. This SHALL hold whether the retry succeeds or fails, and also when the person has come back to the page since. A person who presses "Try again" while another page is already opening SHALL count as having left the page.

#### Scenario: Page left during the retry
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project while the line-up loads, the focus is on the body of the page and the line-up of the other project fails to load
- **THEN** the focus stays on the body of the page and "Try again" of the other project does not have it

#### Scenario: Retry succeeds after another project was opened
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project whose section "Line-up" shows, the focus is on the body of the page and the retry of the first project succeeds
- **THEN** the focus stays on the body of the page and the heading "Line-up ({count})" of the other project does not have it

#### Scenario: Retry pressed while another project opens
- **WHEN** an organizer opens another project, presses "Try again" in the section "Line-up" of the first one, which still shows while the other one loads, the other project shows, the focus is on the body of the page and the retry succeeds
- **THEN** the focus stays on the body of the page and the heading "Line-up ({count})" of the other project does not have it

#### Scenario: Back on the page before the retry fails
- **WHEN** an organizer presses "Try again" in the section "Line-up" of a project, opens another project, goes back while the retry still loads, the focus is on the body of the page and the retry fails
- **THEN** the alert stands in the section "Line-up" and the focus stays on the body of the page

### Requirement: Focus after retries of several parts
While a "Try again", in German "Erneut versuchen", that was pressed later still loads, the focus SHALL wait for the result of that one, whether the earlier retry succeeds or fails. An earlier retry of the same part SHALL not end that wait.

#### Scenario: Another part retried afterwards
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", in German "Mitwirkende", and the gatherings load before the line-up does
- **THEN** the focus moves to the heading "Line-up ({count})", in German "Mitwirkende ({count})", once the line-up has loaded, and not to the heading "Gatherings" before

#### Scenario: Earlier retry fails while a later one loads
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", and the gatherings fail again before the line-up has an answer, once with status 500 and once without any answer
- **THEN** the focus stays off "Try again" in the section "Gatherings" while the line-up loads, moves to the heading "Line-up ({count})" when the line-up loads and to "Try again" in the section "Line-up" when it fails again

#### Scenario: Part retried twice
- **WHEN** the gatherings and the line-up of a project fail to load, an organizer presses "Try again" in the section "Gatherings" and then in the section "Line-up", the alert of the line-up appears anew while the sections still load, the organizer presses its "Try again" too, the first retry of the line-up ends and the gatherings fail again
- **THEN** the focus stays off "Try again" in the section "Gatherings" and moves to the heading "Line-up ({count})" once the line-up has loaded
