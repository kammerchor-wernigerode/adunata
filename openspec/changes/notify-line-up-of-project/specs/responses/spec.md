## RENAMED Requirements

- FROM: `### Requirement: Dialog of "Notify members"`
- TO: `### Requirement: Dialog of "Notify line-up" on the overview`

- FROM: `### Requirement: Focus in the dialog of "Notify members"`
- TO: `### Requirement: Focus in the dialog of "Notify line-up" on the overview`

- FROM: `### Requirement: Outcome of "Notify members"`
- TO: `### Requirement: Outcome of "Notify line-up" on the overview`

- FROM: `### Requirement: Closing the dialog "Notify members?" during the send`
- TO: `### Requirement: Closing the dialog of "Notify line-up" on the overview during the send`

## MODIFIED Requirements

### Requirement: Notify action on the overview
While an active member at a gathering is not notified yet and the gathering is neither cancelled nor ended, the summary of the overview SHALL offer next to the remind button "Notify line-up ({count})", in German "Mitwirkende benachrichtigen ({count})", with the variant `primary`, where `{count}` counts these members and is part of the accessible name. It SHALL be the one `primary` action of the overview.

#### Scenario: Button names the count
- **WHEN** an organizer opens the overview of an open gathering at which four active members and one inactive member are not notified yet
- **THEN** the summary shows the button "Notify line-up (4)", in German "Mitwirkende benachrichtigen (4)", with the variant `primary`

#### Scenario: One member
- **WHEN** one active member at an open gathering is not notified yet
- **THEN** the summary shows "Notify line-up (1)"

#### Scenario: Everyone notified
- **WHEN** every active member at a gathering is notified
- **THEN** the overview shows no button to notify

#### Scenario: Closed gathering
- **WHEN** a gathering with members who are not notified yet is cancelled or has ended
- **THEN** the overview shows no button to notify

### Requirement: Dialog of "Notify line-up" on the overview
The button SHALL open a shadcn `Dialog` with the title "Notify the line-up?", in German "Mitwirkende benachrichtigen?", the text "4 members of the line-up receive the invitation to {title}.", in German "4 Mitwirkende bekommen die Einladung zu {title}.", and below it the names as text, joined as places are joined. With more than twelve names they SHALL stand behind "Show names", in German "Namen zeigen". It SHALL offer "Notify", in German "Benachrichtigen", and "Back", in German "Zurück".

#### Scenario: Dialog with four names
- **WHEN** an organizer chooses "Notify line-up (4)" on the overview of "Probe"
- **THEN** a dialog opens with "Notify the line-up?", "4 members of the line-up receive the invitation to Probe.", the four names joined with "and", "Notify" and "Back", and no mail is queued

#### Scenario: Many names
- **WHEN** an organizer opens the dialog for 13 members
- **THEN** the names stand behind "Show names", and choosing it shows all 13

### Requirement: Focus in the dialog of "Notify line-up" on the overview
On opening this dialog the focus SHALL lie on "Back", so that Enter sends nothing. The dialog SHALL trap Tab, close with Escape while no send runs and return the focus to its trigger. Nothing SHALL be sent before "Notify".

#### Scenario: Focus on opening
- **WHEN** an organizer opens the dialog
- **THEN** the focus lies on "Back"

#### Scenario: Enter on opening sends nothing
- **WHEN** an organizer opens the dialog and presses Enter
- **THEN** the dialog closes and no mail is queued

#### Scenario: Escape
- **WHEN** an organizer opens the dialog and presses Escape
- **THEN** the dialog closes, the focus is on "Notify line-up (4)" and no mail is queued

### Requirement: Outcome of "Notify line-up" on the overview
After the server accepts, the dialog SHALL close, the overview SHALL reload and the success alert "4 members of the line-up notified.", in German "4 Mitwirkende benachrichtigt.", or "One member of the line-up notified.", in German "Ein Mitwirkender benachrichtigt.", SHALL stand in the summary and take the focus. When the server reports a count of 0, the alert SHALL read "Nobody left to notify.", in German "Niemand mehr zu benachrichtigen." When the server refuses or fails, the dialog SHALL stay open and show the text that "Text of a failed action" of `user-interface` gives in a region with `role="alert"` inside it, and nothing SHALL be sent.

#### Scenario: Server accepts
- **WHEN** an organizer confirms with "Notify" and the server reports a count of 4
- **THEN** the dialog closes, the rows no longer read "not notified yet", the button to notify is gone and the focus is on "4 members of the line-up notified."

#### Scenario: Server refuses
- **WHEN** an organizer confirms with "Notify" and the server answers with status 422 and the code `cancelled`
- **THEN** the dialog stays open and shows "This gathering was cancelled in the meantime.", in German "Dieses Treffen wurde inzwischen abgesagt."

#### Scenario: Server fails
- **WHEN** an organizer confirms with "Notify" and the server answers with status 500
- **THEN** the dialog stays open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}."

### Requirement: Taken out member left out of counts
Wherever a requirement speaks of the invitations of a gathering, its invited members or the members at it, the taken out member SHALL be left out. That covers the counts of the gathering list and of the page of a project, the counts behind each name in the section "Line-up" of a project, the rows, totals, filters, count and staffing block of the overview, the CSV file, the attendees and counts of the response page, "Notify line-up", the reminder and the mail and question of a cancellation.

#### Scenario: Overview and CSV file
- **WHEN** an organizer opens the overview of a gathering at which Clara is taken out and downloads its CSV file
- **THEN** neither the rows, the totals, the filters and the staffing block nor the CSV file hold Clara

#### Scenario: Response page of others
- **WHEN** Clara accepted a gathering, an organizer takes her off it and Ben opens his personal link to that gathering
- **THEN** the attendees on Ben's page do not hold Clara and its counts do not count her

#### Scenario: Notify, remind and cancel
- **WHEN** an organizer notifies the members of a gathering at which Clara is taken out while not notified, reminds its pending members while Ben is taken out while pending, and then cancels it
- **THEN** neither Clara nor Ben receives a mail

### Requirement: Closing the dialog of "Notify line-up" on the overview during the send
While the send runs, Escape, "Back" and a click outside the dialog "Notify the line-up?" SHALL leave it open, and "Back" SHALL be disabled like "Notify". The dialog SHALL close on its own only after a successful send. After a failed send, "Back", Escape and a click outside SHALL close it again.

#### Scenario: Escape during the send
- **WHEN** an organizer presses "Notify" and then Escape before the server answers
- **THEN** the dialog stays open, and once the server answers with status 201 the dialog closes and the summary shows "4 members of the line-up notified."

#### Scenario: "Back" during the send
- **WHEN** an organizer presses "Notify" and the server has not answered yet
- **THEN** "Back" and "Notify" are disabled, and a click on "Back" leaves the dialog open

#### Scenario: Click outside during the send
- **WHEN** an organizer presses "Notify" and then clicks outside the dialog before the server answers
- **THEN** the dialog stays open

#### Scenario: Failed send after a close attempt
- **WHEN** an organizer presses "Notify", then Escape before the server answers, and the server answers with status 500
- **THEN** the dialog is still open and shows "Adunata could not do this. If it happens again, tell the operator the error {id}." in its region with `role="alert"`, and "Back" then closes it and returns the focus to "Notify line-up (4)"
