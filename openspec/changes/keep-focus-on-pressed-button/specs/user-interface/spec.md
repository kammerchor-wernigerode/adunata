## ADDED Requirements

### Requirement: Focus after a failed request
A control that disables its pressed button while a request runs SHALL put the focus back on that button once the request has failed unexpectedly and the button is enabled again. The focus SHALL never stay on the body of the page. For an item of a menu, which closes with the press, the focus SHALL be on the trigger of the menu. In an open dialog the focus SHALL never leave the dialog. The rule SHALL hold unless the person has moved the focus to another control during the request. A control that moves the focus to a notice, a title or a refused field after a failure SHALL keep that rule. After a request that succeeds, each control SHALL keep its own focus rule. A press while the request runs SHALL start no second request. The buttons of a withdraw period follow "Withdraw and focus during the period" instead.

Each scenario below presses the button so that the focus lies on the body while the request runs, lets the server answer the request with status 500 and waits for the focus.

#### Scenario: Send of the invitations
- **WHEN** an organizer presses "Send {count} invitations", in German "{count} Einladungen senden", in the step "Check" of the invite page of a gathering, and once more on the invite page of a project, and `POST` of the invitations fails
- **THEN** each step shows "The invitations were not sent. Try again.", in German "Die Einladungen sind nicht verschickt. Versuch es noch einmal.", and "Send {count} invitations" is enabled and has the focus

#### Scenario: Save of a line-up
- **WHEN** an organizer ticks a member on the line-up page of a project, and once more on the line-up page of a gathering, presses "Save", in German "Speichern", and the save fails
- **THEN** each page shows "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", and "Save" is enabled and has the focus

#### Scenario: Sign-in
- **WHEN** someone enters a mail address on the sign-in page and presses "Send sign-in link", in German "Anmeldelink senden", and the request fails, and someone presses "Sign in", in German "Anmelden", on the page of a sign-in link and the confirmation fails
- **THEN** each page shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Step "Check the change"
- **WHEN** an organizer presses "Save and add to the project", in German "Speichern und ins Projekt hängen", in the step "Check the change" and the save fails before the server took it
- **THEN** the step shows "Something went wrong. Try again." and "Save and add to the project" is enabled and has the focus

#### Scenario: Controls of a gathering
- **WHEN** an organizer presses "Cancel gathering", in German "Treffen absagen", in the question of the page of a gathering, "Resend", in German "Neu senden", next to a failed mail in the overview, "Take back {name}" in the list "Taken out", and "Resend" and "Revoke link", in German "Link widerrufen", on the page of an invitation, and each request fails
- **THEN** each control shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Controls of a member of a project
- **WHEN** an organizer presses "Add to the line-up", in German "Von Hand eintragen", on the page of an asked member, and "Invite again", in German "Erneut einladen", "Resend" and "Revoke link" in the section "Link to the project", and each request fails
- **THEN** each section shows "Something went wrong. Try again." and the pressed button is enabled and has the focus

#### Scenario: Send in a dialog
- **WHEN** an organizer presses "Notify", in German "Benachrichtigen", in the dialog of the overview of a gathering, "Send reminders", in German "Erinnerungen senden", in the dialog "Remind members?", in German "Mitglieder erinnern?", and "Send reminders" in the dialog "Remind the line-up?", and each send fails
- **THEN** each dialog stays open, shows "Something went wrong. Try again." and its send button is enabled and has the focus

#### Scenario: Retry after a failed load
- **WHEN** a list fails to load, an organizer presses "Try again", in German "Erneut versuchen", in its alert and the load fails again, and a page fails to load, someone presses "Try again" on that page and the load fails again
- **THEN** the alert and the page still stand and the pressed "Try again" is enabled and has the focus

#### Scenario: Sign-out from the menu
- **WHEN** an organizer opens the menu "Account of {name}", in German "Konto von {name}", presses "Sign out", in German "Abmelden", and the sign-out fails
- **THEN** "Something went wrong. Try again." stands next to the trigger and the trigger has the focus

#### Scenario: Focus moved during the request
- **WHEN** an organizer presses "Resend" on the page of an invitation, moves the focus to another link of the page while the request runs and the request fails
- **THEN** the focus stays on that link

#### Scenario: Refusal keeps its own target
- **WHEN** the server refuses a save of the form of a member with 422 for the field "Mail address"
- **THEN** the focus is on the field "Mail address", not on "Save"

#### Scenario: Second press while running
- **WHEN** an organizer presses "Notify" in the dialog of the overview of a gathering and presses it again with the keyboard before the answer arrives
- **THEN** exactly one `POST` of the notification goes out

## MODIFIED Requirements

### Requirement: Widths inside a page
A block of running text on a page of the listing width SHALL keep to the reading width. A field for a short value, such as a search, SHALL be at most as wide as a named field width. A width SHALL be stated as a number only in the one place that defines the named widths. Pages and blocks SHALL refer to a width by its name.

#### Scenario: Description on a listing page
- **WHEN** an organizer reads the description of a gathering above its overview on a screen 1280 px wide
- **THEN** no line of the description is longer than the reading width

#### Scenario: Search field
- **WHEN** an organizer opens the list of members on a screen 1280 px wide
- **THEN** the search field is narrower than the list

#### Scenario: Widths of the line-up and the overview
- **WHEN** someone reads `client/src/routes/_organizer/projects/-components/ProjectLineUp.tsx` and `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewSummary.tsx`
- **THEN** neither file states a width as a number in `rem`, and each width they use is a name defined in `client/src/index.css`

#### Scenario: Alert regions in the section "Line-up" of a member
- **WHEN** a request in the section "Line-up" on the page of an asked member fails, and once more on the page of a member in the line-up, on a screen 1280 px wide
- **THEN** in both sections the region with `role="alert"` is no wider than the reading width
