## MODIFIED Requirements

### Requirement: Bar of the form of a section
"Save" and "Cancel" SHALL stand in a bar at the lower edge of the form, set apart by an edge, which sticks to the bottom of the window while the list scrolls, as "Bar of the page "Edit line-up"" of the projects describes. The bar SHALL hold the region with `role="alert"` of the form above the buttons.

#### Scenario: Bar sticks while the list scrolls
- **WHEN** an organizer opens the form of a section at 1280 by 720 px while 100 members exist and scrolls to the middle of the list
- **THEN** "Save" and "Cancel" stand fully visible at the bottom of the window, with an edge above them

#### Scenario: Focused checkbox above the bar
- **WHEN** an organizer moves the focus with Tab to the checkbox of the last row of the list
- **THEN** the checkbox stands fully above the bar

#### Scenario: Fields clear of the bar in a short window
- **WHEN** an organizer opens the form of a section with 22 members at 1280 by 480 px with text at 200 %, where the bar sticks over the lower part of the form on load, and moves the focus to the field "Name", the search, each option of "Show" and the checkbox of the first and of the last row
- **THEN** each of them stands fully above the top of the bar once it has the focus, and the page scrolls only vertically

### Requirement: Bar that ends a card of the form of a section
The bar SHALL end a card by its look while it lies outside the group "Members" as "Bar of the form of a section outside the group "Members"" asks. The card SHALL have no bottom edge and no rounded bottom corners of its own, the edge of 1 px on top of the bar SHALL be the only line between them, no gap SHALL stand between them and the bar SHALL be as wide as the card. The bar SHALL bring the bottom edge and the bottom corners of the card. One place SHALL decide the edges of a card that the bar ends, and the form SHALL not depend on a gap of its parent to close the join.

#### Scenario: Bar joins the card of the rows
- **WHEN** an organizer opens the form of Alto while members exist, at 1280 px and at 320 px wide, with the list scrolled to its end
- **THEN** the top of the bar equals the bottom of the card of the rows, the left and right of the bar equal those of the card, the card has a bottom edge of 0 px and a bottom left radius of 0 px, and the bar has a top edge of 1 px and a bottom edge of 1 px
- **AND** at 1280 px the bottom left radius of the bar equals the top left radius of the card, and at 320 px it is 0 px

#### Scenario: Bar joins the card of the field "Name"
- **WHEN** an organizer opens the form of a section while no member exists, at 1280 px and at 320 px wide
- **THEN** the top of the bar equals the bottom of the card of the field "Name", the left and right of the bar equal those of the card, the card has a bottom edge of 0 px and a bottom left radius of 0 px, and the bar has a top edge of 1 px and a bottom edge of 1 px
- **AND** at 1280 px the bottom left radius of the bar equals the top left radius of the card, and at 320 px it is 0 px

#### Scenario: One place for the join
- **WHEN** someone reads `client/src/components/ActionBar.tsx` and the files in `client/src/routes/_organizer/settings/sections/-components/`
- **THEN** `ActionBar.tsx` holds no negative top margin, and neither `SectionForm.tsx` nor `MembersField.tsx` holds `rounded-b-none` or `border-b-0`, because both cards take their bottom edges from a variant of `Section`
