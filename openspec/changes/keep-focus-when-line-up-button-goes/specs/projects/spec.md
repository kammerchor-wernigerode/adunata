# Spec Delta

## ADDED Requirements

### Requirement: Focus when a button that mails the line-up leaves the page
When a read of the line-up finds no recipient and "Notify line-up" or "Remind line-up" therefore leaves the page while it holds the focus, the focus SHALL move to the main heading of the page. The focus SHALL also be on the main heading when that read returns after the organizer closed the dialog without a successful send and before the focus is back on the button. When another element of the page holds the focus as the button leaves, the focus SHALL stay there.

#### Scenario: Read returns after the dialog closed
- **WHEN** the answer to "Notify line-up (2)" is lost although the server notified both members, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Notify line-up (2)" and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the main heading has the focus

#### Scenario: Reminder leaves the page
- **WHEN** the send of "Remind line-up (2)" fails, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Remind line-up (2)" and the read then finds nobody left to remind
- **THEN** "Remind line-up" is missing and the main heading has the focus

#### Scenario: Read returns while the dialog closes
- **WHEN** the send of "Notify line-up (2)" fails, the organizer presses "Back" and the read finds nobody left to notify before the closing dialog has given the focus back
- **THEN** "Notify line-up" is missing and the main heading has the focus once the dialog is gone

#### Scenario: Focus is elsewhere
- **WHEN** the organizer closed the dialog after a failed "Notify line-up (2)" and moved the focus to the link that edits the project, and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the link still has the focus
