# Spec Delta

## MODIFIED Requirements

### Requirement: One step for a fast page
A press that opens a page SHALL start one clock, also for a page it leads on to, and the requests of the page, all at once as soon as the session is known. Until 1 second after the press the page that is already shown SHALL stay. When all data arrive before that, the new page SHALL appear complete and without a skeleton. A page without a skeleton of its own SHALL keep the shown page until the data that its loader waits for are there.

#### Scenario: Everything arrives in time
- **WHEN** an organizer opens a gathering from the gathering list, the gathering has its answer and the responses get theirs before 1 second has passed
- **THEN** the gathering list stays until both are there, and the page then appears with its responses and never shows a skeleton

#### Scenario: Requests start together
- **WHEN** an organizer opens a gathering and no request has an answer yet
- **THEN** the requests for the gathering and for its responses have both gone out

#### Scenario: Notice starts a second navigation
- **WHEN** an organizer invites members, the page of the gathering opens with the notice about them after more than 1 second and the responses are still missing
- **THEN** the skeleton of the responses stays without a gap, and the clock does not start again

#### Scenario: Pressed page leads to another page
- **WHEN** an organizer opens the page to invite members to a gathering, the gathering answers after 0.9 seconds as cancelled and the responses have no answer
- **THEN** the page of the gathering appears 1 second after the press with a skeleton in place of the responses

#### Scenario: Page without a skeleton
- **WHEN** an organizer presses "Invite members", in German "Mitglieder einladen", on the page of a gathering and the members have no answer after 1 second
- **THEN** the page of the gathering stays until they have one, and the page to invite then appears with its title and its choice together

### Requirement: States of an area
An area is a part of a page that has a heading and may fail on its own. It SHALL show exactly one of its skeleton, its content, its empty state or its failure. An empty state SHALL show only after an answer. The other areas SHALL stay usable while one loads or has failed. An area that only some records have SHALL show nothing until an answer says that the record has it, or until its data fail.

#### Scenario: One area fails
- **WHEN** the line-up of an open gathering in a project fails and its responses load
- **THEN** the section "At this gathering", in German "An diesem Treffen", shows its failure, and the responses show their content

#### Scenario: Two areas need the data that fail
- **WHEN** the overview of an open gathering in no project fails
- **THEN** the responses and the section "Invitations", in German "Einladungen", each show their failure, and "Cancel gathering", in German "Treffen absagen", and "Delete gathering", in German "Treffen löschen", stay usable

#### Scenario: Area that only some records have
- **WHEN** an organizer opens the invitation of a member to a gathering in a project and the request for the line-up fails
- **THEN** the page stays usable and the section "This gathering", in German "Dieses Treffen", shows the failure with "Try again", which loads only the line-up

### Requirement: Failure of an area
A failed area SHALL show in its place the text "The server did not answer. Try again in a moment.", in German "Der Server hat nicht geantwortet. Versuch es in einem Moment noch einmal.", with "Try again", in German "Erneut versuchen", which loads only this area. Data that another area needs too SHALL load for both. The failure SHALL stay while the retry runs, and no skeleton SHALL come back. The focus after the retry follows "Focus after a successful retry of a part" and "Focus after a retry that fails again".

#### Scenario: Retry runs
- **WHEN** an organizer presses "Try again" in a failed area and the request has no answer after 1 second
- **THEN** the failure still stands, "Try again" is locked and no skeleton shows

#### Scenario: Retry works
- **WHEN** that request then succeeds
- **THEN** the content stands in place of the failure and the heading of the area has the focus

#### Scenario: Retry fails
- **WHEN** that request then fails
- **THEN** the failure stands and "Try again" is enabled and has the focus

#### Scenario: Two failed areas
- **WHEN** two areas of a page that need different data failed and an organizer presses "Try again" in one of them
- **THEN** only the requests of that area go out and the failure of the other area stays

#### Scenario: Retry of data that two areas need
- **WHEN** the overview of an open gathering in no project failed and an organizer presses "Try again" in the section "Invitations", in German "Einladungen", and the request succeeds
- **THEN** exactly one request for the overview went out, the responses and the section show their content and the heading of the section has the focus

### Requirement: Place of the warning about the last state
When one area of a page is out of date, the warning SHALL stand below the heading of that area. When two or more are, or when data are out of date that belong to no area or to an area without a visible heading, one warning SHALL stand above the page and none in an area. Data that two areas need SHALL count only for the first of them. Above the page means above the main heading in the frame of the organizer area and above the first section in the narrow frame.

#### Scenario: One area
- **WHEN** only the line-up fails to load again on the page of a project
- **THEN** the warning stands below the heading "Line-up ({count})" and nowhere else

#### Scenario: Two areas
- **WHEN** the responses and the line-up of an open gathering in a project fail to load again
- **THEN** one warning stands above the page and no area holds one

#### Scenario: Data of the whole page
- **WHEN** the gathering fails to load again on its page
- **THEN** one warning stands above the page

#### Scenario: Data that two areas need
- **WHEN** only the overview of an open gathering in no project with invitations fails to load again
- **THEN** the warning stands below the heading of the responses and nowhere else

#### Scenario: Data that two areas need without a heading of the first
- **WHEN** only the overview of an open gathering without invitations fails to load again
- **THEN** one warning stands above the page and no area holds one

### Requirement: Retry from the warning about the last state
"Try again" in the warning SHALL load the data that are out of date and that the warning stands for. The warning SHALL stay at its place until every load of the retry has ended. When it succeeds, the focus SHALL go to the heading of the area, or to the main heading for a warning above the page. When it fails, the warning SHALL stay and "Try again" SHALL have the focus. The limits of the focus after a retry of a part SHALL hold here too.

#### Scenario: Retry works
- **WHEN** an organizer presses "Try again" in the warning above the page of a gathering and the data load
- **THEN** the warning is gone and the main heading has the focus

#### Scenario: Retry fails
- **WHEN** an organizer presses "Try again" in a warning, the load has no answer after 1 second and then fails
- **THEN** the warning stood all the time, its button was locked during the load, and "Try again" is enabled and has the focus

#### Scenario: One of two areas loads first
- **WHEN** the responses and the line-up of an open gathering in a project are out of date, an organizer presses "Try again" in the warning above the page, the line-up loads and then the responses fail again
- **THEN** the warning stood above the page with the focus on its button until the responses failed, and then the warning stands below the heading of the responses and its "Try again" has the focus
