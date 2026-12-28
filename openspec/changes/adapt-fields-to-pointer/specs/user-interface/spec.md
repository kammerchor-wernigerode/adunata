# Spec Delta

## MODIFIED Requirements

### Requirement: Look of a disabled field
A field that is disabled or read-only SHALL have a fill and a solid edge of 1 px in the separator colour and its text in the text colour at full opacity. That holds for text fields, selects, search fields in a form, day fields and checkboxes. The chevron of a select SHALL have the soft text colour, and the check mark of a checkbox the text colour.

#### Scenario: Empty disabled field
- **WHEN** an organizer sees an empty disabled field next to an empty open one, in light and in dark colours
- **THEN** the disabled one is filled in the separator colour and the open one in the surface colour

#### Scenario: Contrast of a locked value
- **WHEN** the end-to-end test of contrast measures the text of a read-only field in light and dark
- **THEN** it reaches at least 4.5:1 against the fill

#### Scenario: Form that saves
- **WHEN** a form disables its fields while it saves
- **THEN** each field has this look until the server answers and keeps its size

### Requirement: Overlays within the Content Security Policy
Opening and closing a dialog, popover or menu SHALL make the browser report no violation of the Content Security Policy and drop no style. While a dialog is open, the page behind it SHALL not scroll. A dialog SHALL look and behave as it does in a browser without the policy.

#### Scenario: Dialog "Notify members"
- **WHEN** an organizer opens and closes the dialog "Notify members?", in German "Mitglieder benachrichtigen?", on the overview of a gathering served with the policy of Adunata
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

## ADDED Requirements

### Requirement: Fields follow the primary pointer
On a device whose primary pointer is coarse, a day field and a select SHALL be the native controls of the device. On every other device a day field SHALL open the calendar of Adunata and a select SHALL open a list in the look of its menus. The highlighted option of that list SHALL have an outline in the highlight colour while the operating system forces its own colours. The width of the window SHALL not matter. A field SHALL keep its kind while its form is open.

#### Scenario: Phone
- **WHEN** a member opens the response form on a phone and chooses "Only part of the time", in German "Nur zeitweise"
- **THEN** the days of arrival and departure are native day fields that carry the days of the gathering as their limits

#### Scenario: Narrow window on a computer
- **WHEN** an organizer with a mouse opens the form of a member in a window 390 px wide and opens the select "Section"
- **THEN** the list of Adunata opens

#### Scenario: Large tablet
- **WHEN** an organizer opens the form of a gathering on a tablet 1280 px wide that is used by touch
- **THEN** the first day is a native day field

#### Scenario: Option that stands for no value
- **WHEN** an organizer chooses "No section", in German "Kein Register", in either kind of select and saves the member
- **THEN** the member has no section

### Requirement: Native day field inside its form
A native day field SHALL have the look of the other fields and SHALL stay inside its form.

#### Scenario: Narrow screen
- **WHEN** a native day field stands in a form at 390 px, with the text at 100 % and at 200 %
- **THEN** no part of the field lies outside the form and the page does not scroll sideways

### Requirement: Calendar closes after a choice
Choosing a day in the calendar SHALL close it and move the focus to its field. Turning the month SHALL leave the calendar open.

#### Scenario: Choose a day
- **WHEN** an organizer opens the calendar of the first day and chooses a day
- **THEN** the calendar closes and the button of the first day has the focus

#### Scenario: Turn the month
- **WHEN** an organizer turns the calendar to the next month
- **THEN** the calendar stays open and the chosen day stays the same
