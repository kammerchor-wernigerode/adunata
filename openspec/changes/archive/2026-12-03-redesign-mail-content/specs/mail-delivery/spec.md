## MODIFIED Requirements

### Requirement: Colour scheme of the HTML part
The frame SHALL declare both colour schemes and SHALL use the light values of the colour roles of the pages. In a mail client that honours the style sheet of the document and reports a dark scheme, it SHALL use the dark values. A link other than the button SHALL have the text colour of its scheme and an underline. Muted text SHALL be `#55646d` in the light scheme and `#a9b6bd` in the dark scheme, and no rule for the text colour SHALL repaint it or the label of the button.

#### Scenario: Dark colour scheme
- **WHEN** a mail client that honours the style sheet shows a mail on a device in the dark scheme
- **THEN** the page, the surface and the text take the dark values of their roles

#### Scenario: Mail client without style sheets
- **WHEN** a mail client ignores the style sheet of the document
- **THEN** the mail shows the light scheme with its surface as a card, whatever scheme the device reports, and stays readable

#### Scenario: Link in the dark scheme
- **WHEN** a mail client shows a mail with a link in the dark scheme
- **THEN** the link has the dark value of the text colour and an underline

#### Scenario: Muted text in the dark scheme
- **WHEN** a mail client that honours the style sheet shows the note about the personal link in the dark scheme
- **THEN** the note has the colour `#a9b6bd`, not the text colour

## ADDED Requirements

### Requirement: Button in the HTML part
The HTML part SHALL show the main action of a mail as a link styled as a button, with a label in the weight 600, no underline and corners of 8 px. Inline styles SHALL give it the background `#2f4a5a` and the label `#ffffff`. The section of the style for the dark scheme SHALL give it the background `#9cc3d5` and the label `#0d1b22`. Its colours SHALL depend only on the colour scheme, never on the width of the screen. Its label SHALL reach a contrast of at least 4.5:1 in both schemes.

#### Scenario: Light scheme
- **WHEN** a mail client shows an invitation mail at 390 px or 1280 px in the light scheme
- **THEN** the button "Jetzt antworten" has the background `#2f4a5a` and a white label

#### Scenario: Dark scheme
- **WHEN** a mail client that honours the style sheet shows the same mail at 390 px or 1280 px in the dark scheme
- **THEN** the button has the background `#9cc3d5` and the label `#0d1b22`

#### Scenario: Rules of the style
- **WHEN** someone reads the style element of a framed mail
- **THEN** the rule for the button with `#9cc3d5` stands inside the section for the dark scheme, the section for screens up to 480 px names no colour of the button, and no rule that sets the text colour with `!important` applies to the button
