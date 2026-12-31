# Spec Delta

## ADDED Requirements

### Requirement: Focus when a button that mails the line-up leaves the page
When a read of the line-up finds no recipient and "Notify line-up" or "Remind line-up" leaves the page while it holds the focus, the focus SHALL move to the main heading. The focus SHALL also be on the main heading when that read returns after the organizer closed the dialog without a successful send and before the focus is back on the button. The page SHALL keep its scroll position in both cases. When another element holds the focus as the button leaves, the focus SHALL stay there.

#### Scenario: Read returns after the dialog closed
- **WHEN** the answer to "Notify line-up (2)" is lost although the server notified both members, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Notify line-up (2)" and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the main heading has the focus

#### Scenario: Reminder leaves the page
- **WHEN** the send of "Remind line-up (2)" fails, the organizer presses "Back" while the page still reads the line-up, the focus is back on "Remind line-up (2)" and the read then finds nobody left to remind
- **THEN** "Remind line-up" is missing and the main heading has the focus

#### Scenario: Read returns while the dialog closes
- **WHEN** the send of "Notify line-up (2)" fails, the organizer presses "Back" and the read finds nobody left to notify before the closing dialog has given the focus back
- **THEN** "Notify line-up" is missing and the main heading has the focus once the dialog is gone and the page does not scroll

#### Scenario: Organizer scrolled away from the button
- **WHEN** the organizer closed the dialog after a failed "Notify line-up (2)", scrolled down while the button kept the focus, and the read then finds nobody left to notify
- **THEN** the main heading has the focus and the page does not scroll

#### Scenario: Focus is elsewhere
- **WHEN** the organizer closed the dialog after a failed "Notify line-up (2)" and moved the focus to the link that edits the project, and the read then finds nobody left to notify
- **THEN** "Notify line-up" is missing and the link still has the focus

### Requirement: Focus after the session ended during a send to the line-up
When the server answers "Notify line-up" or "Remind line-up" with status 401 and the sign-in page opens, the dialog that leaves with the page SHALL NOT take the focus from the field for the mail address.

#### Scenario: Session ended during the send
- **WHEN** the organizer sends "Notify line-up (2)" and the server answers with status 401
- **THEN** the sign-in page opens and the field "Mail address", in German "Mailadresse", keeps the focus

### Requirement: Scroll position when "Send invitations" leaves the section "Shortlisted"
When the main heading of the page of a project takes the focus because the section "Shortlisted" no longer offers "Send invitations", the page SHALL keep its scroll position. This SHALL hold when the button leaves while it holds the focus and when the dialog "Send invitations?" closes without a successful send after the button left.

#### Scenario: Button leaves while it holds the focus
- **WHEN** the focus is on "Send invitations (2)", the organizer scrolled away from the button and the page reads its data again after another organizer invited both members
- **THEN** "Send invitations" is missing, the main heading has the focus and the page does not scroll

#### Scenario: Dialog closes after the button left
- **WHEN** the answer to "Send invitations (2)" is lost although the server invited both members, the page has read its data again and the organizer presses "Back"
- **THEN** the dialog closes, the main heading has the focus and the page does not scroll
