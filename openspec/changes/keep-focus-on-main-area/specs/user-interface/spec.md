# user-interface

## MODIFIED Requirements

### Requirement: Limits of the focus after a failed request
The rule "Focus after a failed request" SHALL hold unless the person has moved the focus to another control, or to the main area with the skip link, during the request. A main area that already had the focus when the person pressed the button SHALL not count as moved. The requirements "Focus after a retry whose page was left" and "Focus after retries of several parts" are exceptions to the rule. A control that moves the focus to a notice, a title or a refused field after a failure SHALL keep that rule, but a refused field SHALL not take the focus from a main area to which the person moved it during the request. After a request that succeeds, each control SHALL keep its own focus rule.

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Resend" on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
- **THEN** the focus stays on that link

#### Scenario: Refusal keeps its own target
- **WHEN** the server refuses a save of the form of a member with 422 for the field "Mail address"
- **THEN** the focus is on the field "Mail address", not on "Save"

#### Scenario: Skip link during a save that fails
- **WHEN** an organizer presses "Save", in German "Speichern", in the form of a member, presses the skip link while the save runs and the save fails with status 500
- **THEN** the form shows "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", "Save" is enabled and the main area has the focus

#### Scenario: Skip link during a save that is refused
- **WHEN** an organizer presses "Save" in the form of a member, presses the skip link while the save runs and the server refuses the save with 422 for the field "Mail address"
- **THEN** the field "Mail address" shows its error and the main area has the focus

#### Scenario: Skip link during a retry that fails
- **WHEN** the list of members fails to load, an organizer presses "Try again", in German "Erneut versuchen", presses the skip link while the list loads and the load fails again
- **THEN** the alert stands, "Try again" is enabled and the main area has the focus

#### Scenario: Skip link during a retry that shows a new alert
- **WHEN** the line-up and the asked members of a project fail to load, an organizer presses "Try again" in the section "Line-up", in German "Mitwirkende", presses the skip link while they load and only the asked members fail again
- **THEN** the alert stands in the section "Asked", in German "Angefragt", and the main area has the focus

#### Scenario: Main area had the focus before a save that fails
- **WHEN** an organizer presses the skip link on the form of a member, "Save" is then pressed without taking the focus, as a click in Safari does, and the save fails with status 500
- **THEN** "Save" is enabled and has the focus

### Requirement: Limits of the focus after a retry of a part
The focus SHALL move to the heading only while it is still on "Try again", in German "Erneut versuchen", or on the body of the page, or on a main area that already had the focus when the person pressed "Try again". It SHALL stay on a main area to which the person moved it with the skip link during the load.

#### Scenario: Focus moved during the load
- **WHEN** an organizer presses "Try again" in the form of a section, moves the focus to "Save", in German "Speichern", while the members load and the load succeeds
- **THEN** the list "Members", in German "Mitglieder", shows and "Save" still has the focus

#### Scenario: Skip link during the load
- **WHEN** the list of members fails to load, an organizer presses "Try again", presses the skip link while the list loads and the load succeeds
- **THEN** the list shows and the main area has the focus

#### Scenario: Main area had the focus before the retry
- **WHEN** the list of members fails to load, an organizer presses the skip link, "Try again" is then pressed without taking the focus, as a click in Safari does, and the load succeeds
- **THEN** the list shows and the main heading "Members", in German "Mitglieder", has the focus
