# Spec Delta

## MODIFIED Requirements

### Requirement: Rows of the list "Members"
Each row SHALL be a checkbox whose `label` holds the name and fills the height of the row, at least 2.75rem. An inactive member SHALL carry "Inactive", in German "Inaktiv". The end of a row SHALL say, muted, "in {section}", in German "im Register {section}", for an unticked member of another section, "moves from {section}", in German "wechselt aus dem Register {section}", for a ticked member of another section and "loses the section", in German "verliert das Register", for a member of this section without a tick.

#### Scenario: Member of another section
- **WHEN** Ben is in Tenor and the form of Alto opens
- **THEN** the row of Ben ends with "in Tenor", in German "im Register Tenor", and once ticked with "moves from Tenor", in German "wechselt aus dem Register Tenor"

#### Scenario: Member who loses the section
- **WHEN** an organizer clears the tick of Anna on the form of Alto while Anna is in Alto
- **THEN** the row of Anna ends with "loses the section", in German "verliert das Register"

#### Scenario: Inactive member
- **WHEN** the inactive member Dora has no section and the form of Alto opens
- **THEN** her row carries "Inactive", in German "Inaktiv", and nothing at its end

#### Scenario: Click on the name
- **WHEN** an organizer clicks the name of Ben
- **THEN** the checkbox of Ben is ticked

### Requirement: Narrow list "Members"
A name of 100 characters in the list "Members" SHALL wrap and never be cut. The status at the end of a row SHALL wrap or move below the name and never leave the row. The form SHALL scroll only vertically at 320 px and at 390 px with text at 200 %.

#### Scenario: Long names at 320 px and at 200 %
- **WHEN** the form of a section lists a member with a last name of 100 characters without spaces who is in another section, shown at 320 px with text at 100 % and at 390 px with text at 200 %
- **THEN** `document.documentElement.scrollWidth` is not larger than its `clientWidth` and the whole name and "in {section}", in German "im Register {section}", stand inside the row
