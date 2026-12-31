# Spec Delta

## ADDED Requirements

### Requirement: Failure of the section of the invitations
The section of the invitations SHALL find out from the overview whether anybody is invited. When data that it needs fail, the failure SHALL stand below its heading and "Cancel gathering", in German "Treffen absagen", SHALL stay. Data that only the section needs SHALL not make the responses fail.

#### Scenario: Overview fails
- **WHEN** the overview of an open gathering without a project fails
- **THEN** the responses and the section "Invitations", in German "Einladungen", each show the failure, the section does not say whether anybody is invited, and "Try again" in one of them loads the overview for both

#### Scenario: Only the line-up fails
- **WHEN** the line-up at an open gathering in a project fails and its overview loads
- **THEN** the responses show, and the section "At this gathering", in German "An diesem Treffen", shows the failure and "Cancel gathering"

#### Scenario: Overview and line-up fail
- **WHEN** the overview of an open gathering in a project and its line-up fail and an organizer presses "Try again" in the card "Responses", in German "Rückmeldungen"
- **THEN** only the overview loads, and the section keeps its failure

#### Scenario: Data that the gathering does not need
- **WHEN** the line-up or the sections fail on the page of a gathering without a project
- **THEN** the section "Invitations" shows no failure

### Requirement: No failure between the deletion of a gathering and the list
From the success of the deletion of a gathering until the gathering list opens, no area of the page SHALL newly show a failure. When the client holds the gathering list already, it SHALL open as "Actions while the list of gatherings loads again" says. Otherwise it SHALL open once it has loaded.

#### Scenario: Responses answer after the deletion
- **WHEN** an organizer deletes a gathering whose responses still load, the deletion succeeds, the responses then answer with status 404 and the gathering list has never had an answer
- **THEN** the page shows no failure, and the gathering list opens once it has loaded

#### Scenario: Sections fail after the deletion
- **WHEN** an organizer deletes an open gathering in a project while the sections still load, the deletion succeeds and that request then fails before the gathering list has had its first answer
- **THEN** the section of the invitations keeps its skeleton and the page shows no failure

#### Scenario: Responses are gone while the deletion shows its sign
- **WHEN** the button of the deletion has just begun to show that it runs, the responses answer with status 404 and the deletion succeeds before that sign has stood for its shortest time
- **THEN** the page shows no failure until the gathering list opens

## MODIFIED Requirements

### Requirement: Areas of the page of a gathering
The gathering SHALL be critical for its page. The responses and the section of the invitations SHALL each be an area of their own. Both SHALL need the overview, and the section of an open gathering in a project SHALL also need the line-up at the gathering and the sections.

#### Scenario: Gathering in a project
- **WHEN** an open gathering in a project has loaded and nothing else has an answer after 1 second
- **THEN** the section reads "At this gathering", in German "An diesem Treffen", and shows a skeleton and an enabled "Cancel gathering"

### Requirement: Parts of the page of a gathering that need only the gathering
As soon as the gathering is there, the head of its page SHALL stand complete, and so SHALL the heading of the section of the invitations, "Cancel gathering", in German "Treffen absagen", where the gathering offers it, and the heading and the button of "Delete gathering", in German "Treffen löschen". Every control of the page SHALL stay. The links to the previous and the next gathering SHALL follow "Links to other gatherings without the list of gatherings" instead.

#### Scenario: Only the gathering is there
- **WHEN** an open gathering without a project has loaded and its overview has no answer after 1 second
- **THEN** the page shows the head with "Edit gathering", in German "Treffen bearbeiten", the skeleton of the responses, the heading "Invitations", in German "Einladungen", with a skeleton below it and an enabled "Cancel gathering", and the heading "Delete gathering" with its enabled button

### Requirement: Failure of the responses of a gathering
When the responses fail, a card with the heading "Responses", in German "Rückmeldungen", SHALL hold the failure in their place. After a retry that works the focus SHALL go to the heading of the summary, or to the main heading of the page when the gathering has no invitation.

#### Scenario: Overview answers with an error
- **WHEN** the server answers the request for the overview with status 500, and once more when the request gets no answer
- **THEN** the head, "Cancel gathering", in German "Treffen absagen", and "Delete gathering", in German "Treffen löschen", stay usable and the card "Responses" shows the failure with "Try again"

#### Scenario: Responses load again
- **WHEN** the organizer presses "Try again" in that card and the overview loads
- **THEN** the responses show and the heading such as "18 of 24 have answered", in German "18 von 24 haben geantwortet", has the focus

## REMOVED Requirements

### Requirement: Failure of the invitations of a gathering
**Reason**: The section of the invitations takes everything it says about the invitations from the overview, so it fails together with the responses.

**Migration**: None. "Failure of the section of the invitations" says what the section shows.

### Requirement: No failure after deleting a gathering
**Reason**: The page of a gathering no longer loads the members, and one scenario named them in its title.

**Migration**: None. "No failure between the deletion of a gathering and the list" holds the same behaviour and names only the sections.
