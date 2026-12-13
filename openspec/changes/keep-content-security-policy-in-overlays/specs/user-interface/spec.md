## ADDED Requirements

### Requirement: Overlays within the Content Security Policy
Opening and closing a dialog, popover or menu SHALL make the browser log no violation of the Content Security Policy and drop no style. While a dialog is open, the page behind it SHALL not scroll. A dialog SHALL look and behave as it does in a browser without the policy.

#### Scenario: Dialog "Notify members"
- **WHEN** an organizer opens and closes the dialog "Notify members?", in German "Mitglieder benachrichtigen?", on the overview of a gathering served with the policy of Adunata
- **THEN** the browser logs no message that contains "Content Security Policy"

#### Scenario: Dialog of the reminder
- **WHEN** an organizer opens and closes the dialog "Remind members?", in German "Mitglieder erinnern?", on the overview of a gathering with pending members, served with the policy of Adunata
- **THEN** the browser logs no message that contains "Content Security Policy"

#### Scenario: Popovers and menu
- **WHEN** an organizer opens and closes the calendar of a day field, the preselection "Apply a preselection" with its list of choices and the menu of the account, on pages served with the policy of Adunata
- **THEN** the browser logs no message that contains "Content Security Policy"

#### Scenario: Page behind an open dialog
- **WHEN** an organizer opens a dialog on a page that is taller than the window and turns the mouse wheel over the page behind it
- **THEN** the page does not scroll and the computed `overflow` of `body` is `hidden`
- **AND** once the dialog closes, the computed `overflow` of `body` is what it was before the dialog opened
