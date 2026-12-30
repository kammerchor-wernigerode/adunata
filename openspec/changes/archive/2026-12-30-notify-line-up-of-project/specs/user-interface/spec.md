## ADDED Requirements

### Requirement: Overlays under the Content Security Policy
Opening and closing a dialog, popover or menu SHALL make the browser report no violation of the Content Security Policy and drop no style. While a dialog is open, the page behind it SHALL not scroll. A dialog SHALL look and behave as it does in a browser without the policy.

#### Scenario: Dialog "Notify the line-up?"
- **WHEN** an organizer opens and closes the dialog "Notify the line-up?", in German "Mitwirkende benachrichtigen?", on the overview of a gathering served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Dialog of the reminder
- **WHEN** an organizer opens and closes the dialog "Remind members?", in German "Mitglieder erinnern?", on the overview of a gathering with pending members, served with the policy of Adunata
- **THEN** the page fires no `securitypolicyviolation` event

#### Scenario: Popovers and menu
- **WHEN** an organizer opens and closes the calendar of a day field, the list of a select, the preselection "Apply a preselection" with its list of choices and the menu of the account, on pages served with the policy of Adunata
- **THEN** the pages fire no `securitypolicyviolation` event

#### Scenario: Page behind an open dialog
- **WHEN** an organizer opens a dialog on a page that is taller than the window and turns the mouse wheel over the page behind it
- **THEN** the page does not scroll and the computed `overflow` of `body` is `hidden`
- **AND** once the dialog closes, the computed `overflow` of `body` is what it was before the dialog opened

## MODIFIED Requirements

### Requirement: Backdrop of a dialog
A dialog that locks the page behind it SHALL darken that page with half transparent black in the light and in the dark colour scheme, without a blur. The dialog SHALL have an edge of 1 px in the colour of the edge of a control, which sets it apart in the dark colour scheme, where its surface is close to the darkened page.

#### Scenario: Backdrop in both schemes
- **WHEN** an organizer opens the question "Delete Anna Bergmann?" or the dialog "Notify the line-up?" in the light and in the dark colour scheme
- **THEN** black at 50 % covers the whole page behind the dialog and the dialog has an edge of 1 px in the colour of the edge of a field

### Requirement: Sign of an action in a dialog
In a dialog only the pressed button SHALL show the sign. The button on the page that opened the dialog SHALL show none while the dialog is open. When the page still loads the result after the dialog has closed, that button SHALL be locked and SHALL show the sign, counted from the press in the dialog, until the message of success stands.

#### Scenario: Send runs
- **WHEN** "Notify", in German "Benachrichtigen", in the dialog of the overview has run for more than 1 second
- **THEN** only "Notify" shows a spinner, "Back", in German "Zurück", is disabled, and Escape and a press outside leave the dialog open

#### Scenario: Overview loads after the send
- **WHEN** the send has succeeded more than 1 second after the press, the dialog has closed and the overview still loads
- **THEN** the button "Notify line-up ({count})" shows the spinner until the notice of success stands, and a press on it opens nothing

## REMOVED Requirements

### Requirement: Overlays within the Content Security Policy
**Reason**: The name of one of its scenarios quotes the old label "Notify members", and a modified requirement keeps the names of its scenarios.
**Migration**: "Overlays under the Content Security Policy" holds the same behavior.
