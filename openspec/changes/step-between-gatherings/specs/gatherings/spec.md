# Spec Delta

## ADDED Requirements

### Requirement: Links to the previous and the next gathering
The page of a gathering SHALL offer a link to the page of the previous gathering and one to the page of the next, also when the gathering is cancelled or has ended. The two SHALL run through all gatherings, whether upcoming, past or cancelled, and SHALL not depend on a project or on the page the organizer came from.

#### Scenario: Step forward and back
- **WHEN** an organizer opens the second of three gatherings and follows the link to the next one and there the link to the previous one
- **THEN** the page of the third gathering opens and then the page of the second

#### Scenario: From past to upcoming
- **WHEN** an organizer opens the latest past gathering while an upcoming one exists
- **THEN** its next gathering is the first upcoming one, whose previous gathering is that past one

#### Scenario: Cancelled gathering between two others
- **WHEN** the gathering after the opened one is cancelled
- **THEN** the link to the next gathering leads to the cancelled one, whose page offers both links and no "Edit gathering"

#### Scenario: Opened from a project
- **WHEN** an organizer opens a gathering from the page of its project and the next gathering in time lies in no project
- **THEN** the link to the next gathering leads to the one without a project

### Requirement: Order of the previous and the next gathering
The links SHALL follow the start of the gatherings, earliest first. Gatherings of the same first day SHALL follow the requirement "Order of gatherings on one day". Gatherings with the same start SHALL follow each other in the order they were created.

#### Scenario: Same start
- **WHEN** three gatherings without times have the same first day and an organizer follows the link to the next gathering from the first to the last and then goes back with the link to the previous one
- **THEN** each of the three opens once in each direction, in reverse order on the way back

#### Scenario: Long gathering that still runs
- **WHEN** a gathering from 1 to 30 June still runs on 20 June and another one from 10 to 11 June has ended
- **THEN** the ended gathering is the next one after the running gathering

#### Scenario: Changed first day
- **WHEN** an organizer moves the first of three gatherings behind the other two and saves
- **THEN** on its page the previous gathering is the one that was last before, and the link to the next gathering is disabled

### Requirement: Look of the links to the previous and the next gathering
Both links SHALL stand on one line above the place and the title, the previous one at the left and the next one at the right edge of the page. Each SHALL take at most half of the width, be at least 2.75rem high and show the title of its target in 0.875rem on one line, cut with an ellipsis where it does not fit. An arrow to the left SHALL stand before the previous title and an arrow to the right after the next one, never cut.

#### Scenario: Long titles on a narrow screen
- **WHEN** both neighbours have titles of 100 characters without spaces and an organizer opens the gathering at 1280 px, at 390 px, at 320 px and at 390 px with text at 200 %
- **THEN** both links stand on one line, each title ends with an ellipsis, both arrows are visible in full and the page does not scroll sideways

#### Scenario: Head below the links
- **WHEN** an organizer opens an open gathering at 390 px
- **THEN** place, title and "Edit gathering" stand below the links as they do without them, and "Edit gathering" is still the first control after the main heading

### Requirement: Names of the links to the previous and the next gathering
The links SHALL stand in a navigation named "Previous and next gathering", in German "Voriges und nächstes Treffen". Their accessible names SHALL be "Previous gathering: {title}" and "Next gathering: {title}", in German "Voriges Treffen: {title}" and "Nächstes Treffen: {title}", with the whole title. A screen reader SHALL not read the arrows.

#### Scenario: Screen reader
- **WHEN** a screen reader reads the link to the next gathering "Rehearsal weekend in Drübeck", whose title is cut on the screen
- **THEN** it reads "Next gathering: Rehearsal weekend in Drübeck", in German "Nächstes Treffen: Rehearsal weekend in Drübeck"

### Requirement: No previous or no next gathering
At the first gathering the link to the previous one and at the last gathering the link to the next one SHALL be disabled. A disabled link SHALL keep its place and its arrow, read "Previous gathering" or "Next gathering", in German "Voriges Treffen" or "Nächstes Treffen", in the muted text colour without an underline, and SHALL react to neither pointer nor keyboard. A screen reader SHALL read it as a disabled link.

#### Scenario: First gathering
- **WHEN** an organizer opens the earliest of several gatherings
- **THEN** "Previous gathering" is a disabled link without an address that Tab skips, and the link to the next gathering works

#### Scenario: Only gathering
- **WHEN** an organizer opens the only gathering
- **THEN** both links are disabled

### Requirement: Text of a disabled link to another gathering
The text of a disabled link to the previous or the next gathering SHALL wrap instead of being cut. The row MAY grow for it when the text is enlarged.

#### Scenario: Text of a disabled link on a narrow screen
- **WHEN** an organizer opens the only gathering at 390 px with text at 200 %
- **THEN** "Previous gathering" and "Next gathering" show in full and the page does not scroll sideways

### Requirement: Links to other gatherings without the list of gatherings
The page of a gathering SHALL request the list of gatherings together with its other data. While that list is missing after 1 second, when it has failed, and when it lacks an opened gathering that exists, both links SHALL be disabled. At text of 100 % the row SHALL keep its height when the list arrives. When a list that the client already holds fails to load again, the links SHALL keep its targets. The row SHALL show neither a skeleton nor a failure nor the warning about the last state.

#### Scenario: List is missing
- **WHEN** the gathering and its areas have loaded and the list of gatherings has no answer after 1 second
- **THEN** the page shows with both links disabled, and once the list arrives they lead to the neighbours and, at text of 100 %, the main heading has not moved

#### Scenario: List fails
- **WHEN** the server answers the request for the list of gatherings with status 500
- **THEN** both links are disabled, the rest of the page stays usable and no failure shows

#### Scenario: List fails to load again
- **WHEN** the links lead to both neighbours, the list of gatherings loads again and the server answers with status 500
- **THEN** both links keep their targets, and the page shows neither a failure nor the warning about the last state

#### Scenario: Gathering that the list does not hold
- **WHEN** the client holds a list from before the opened gathering was created
- **THEN** both links are disabled until the list has loaded again

### Requirement: Actions while the list of gatherings loads again
Cancelling a gathering, deleting it and taking a member back SHALL not wait for the list of gatherings to load again. After a deletion the list SHALL open without the deleted gathering, also before it has loaded again, and each project in it SHALL show the span of its remaining gatherings. Until the list opens, the links to the previous and the next gathering SHALL keep their targets.

#### Scenario: List loads again after a cancellation or a deletion
- **WHEN** the page of a gathering has the list of gatherings, an organizer cancels or deletes the gathering and the list then gets no answer
- **THEN** the question closes after the cancellation, and after the deletion the list of gatherings opens with the gatherings loaded before, without the deleted one

#### Scenario: Span of a project after a deletion
- **WHEN** an organizer deletes the last gathering of a project that has an earlier one and the list of gatherings then gets no answer
- **THEN** the project shows the span of the earlier gathering in the list

#### Scenario: Links between a deletion and the list
- **WHEN** the links lead to both neighbours, an organizer deletes the gathering and its page still shows while the list of gatherings opens
- **THEN** both links keep their targets

#### Scenario: List loads again after a member was taken back
- **WHEN** an organizer chooses "Take back" for a member and the list of gatherings then gets no answer
- **THEN** the notice names the member and the focus moves as it does with an answer

## MODIFIED Requirements

### Requirement: Areas of the page of a gathering
The gathering SHALL be critical for its page. The responses and the invitations SHALL each be an area of their own. As soon as the gathering is there, its head SHALL stand complete, and so SHALL the heading of the section of the invitations, "Cancel gathering", in German "Treffen absagen", where the gathering offers it, and the heading and the button of "Delete gathering", in German "Treffen löschen". Every control of the page SHALL stay. The links to the previous and the next gathering SHALL follow "Links to other gatherings without the list of gatherings" instead.

#### Scenario: Only the gathering is there
- **WHEN** an open gathering without a project has loaded and neither its responses nor its invitations have an answer after 1 second
- **THEN** the page shows the head with "Edit gathering", in German "Treffen bearbeiten", the skeleton of the responses, the heading "Invitations", in German "Einladungen", with a skeleton below it and an enabled "Cancel gathering", and the heading "Delete gathering" with its enabled button

#### Scenario: Gathering in a project
- **WHEN** an open gathering in a project has loaded and nothing else has an answer after 1 second
- **THEN** the section reads "At this gathering", in German "An diesem Treffen", and shows a skeleton and an enabled "Cancel gathering"

### Requirement: No failure after deleting a gathering
From the success of the deletion of a gathering until the gathering list opens, no area of the page SHALL newly show a failure. When the client holds the gathering list already, it SHALL open as "Actions while the list of gatherings loads again" says. Otherwise it SHALL open once it has loaded.

#### Scenario: Responses answer after the deletion
- **WHEN** an organizer deletes a gathering whose responses still load, the deletion succeeds, the responses then answer with status 404 and the gathering list has never had an answer
- **THEN** the page shows no failure, and the gathering list opens once it has loaded

#### Scenario: Members or sections fail after the deletion
- **WHEN** an organizer deletes a gathering while the members, or in a project the sections, still load, the deletion succeeds and that request then fails before the gathering list has had its first answer
- **THEN** the section of the invitations keeps its skeleton and the page shows no failure

#### Scenario: Responses are gone while the deletion shows its sign
- **WHEN** the button of the deletion has just begun to show that it runs, the responses answer with status 404 and the deletion succeeds before that sign has stood for its shortest time
- **THEN** the page shows no failure until the gathering list opens
