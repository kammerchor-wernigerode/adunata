## MODIFIED Requirements

### Requirement: Trigger that forms the head of a card
A trigger of a fold that forms the head of its card SHALL share each edge the card draws instead of the edge of a control, so that exactly one line of 1 px bounds it on each side, and SHALL draw its own edge in the separator colour on a side where the card has none, so that all four lines have one colour. Each corner of the trigger that is a corner of its card SHALL have the corner radius of the card. While the fold is open, the bottom corners of the trigger SHALL be straight, so that its background and its focus outline end at the straight top edge of the open content and leave no wedge of card colour.

#### Scenario: Trigger that spans its card on a wide screen
- **WHEN** an organizer opens the gathering list with a past year, the page of a project with five upcoming gatherings and the page of a project with past gatherings, and a member opens the personal link of a project with past gatherings, each at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger of the year, of "More upcoming gatherings (2)", of "Past and cancelled ({count})" and of "Past ({count})" shows exactly one line of 1 px on its left, its right, its top and its bottom, no two lines stand side by side, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card between phone and desktop
- **WHEN** the same pages open at 600 px, where the cards of the gathering list and of the page of a project run from edge to edge and the card of the personal page of a project is a card with four edges
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card on a phone
- **WHEN** the same pages open at 390 px, where their cards run from edge to edge without side edges, in the light and in the dark colour scheme
- **THEN** each of the four triggers shows exactly one line of 1 px on its left, its right, its top and its bottom, where the lines on the left and the right are its own edge, and the four lines have the same colour as the top edge of its card

#### Scenario: Trigger that spans its card under forced colours
- **WHEN** the operating system forces its own colours and the same pages open at 1280 px, at 600 px and at 390 px
- **THEN** each of the four triggers is bounded on every side by a visible line of 1 px

#### Scenario: Corners of a folded trigger
- **WHEN** the same pages open at 1280 px, at 600 px and at 390 px with each of the four folds closed
- **THEN** the computed `border-top-left-radius`, `border-top-right-radius`, `border-bottom-left-radius` and `border-bottom-right-radius` of each trigger equal those of its card

#### Scenario: Corners of an open trigger
- **WHEN** the same pages open at 1280 px, at 600 px and at 390 px with each of the four folds open
- **THEN** the computed `border-top-left-radius` and `border-top-right-radius` of each trigger equal those of its card, and its computed `border-bottom-left-radius` and `border-bottom-right-radius` are `0px`

### Requirement: Focus indicator
A control that has keyboard focus SHALL show an outline of 2 px in the text colour with a gap of 2 px to the control. A control that spans its card, such as a trigger that forms the head of a card, SHALL draw the same outline inside itself instead, with its outer side 2 px inside the edge of the control and its corners following the corners of the control, so that the card shows the whole outline and no element around the control cuts any part of it off. The outline SHALL never share a line with the edge of a chosen option or of a field with an error.

#### Scenario: Focus on a chosen option
- **WHEN** a chosen option has keyboard focus
- **THEN** its edge in the primary colour and the outline in the text colour are two separate lines

#### Scenario: Focus on a trigger that forms the head of a card
- **WHEN** someone moves the keyboard focus with Tab onto the year of past gatherings in the gathering list, onto "More upcoming gatherings (2)" and "Past and cancelled ({count})" on the page of a project and onto "Past ({count})" on the personal page of a project, at 390 px, at 600 px and at 1280 px, in the light and in the dark colour scheme, folded and open
- **THEN** the trigger matches `:focus-visible`, its computed outline is solid, 2 px wide and in its own text colour, its computed `outline-offset` is -4 px, and the left, the right, the top and the bottom edge of the outer rectangle of the outline each lie inside the card within the card's edges and inside the padding box of every ancestor of the trigger whose computed `overflow-x` or `overflow-y` is not `visible`
