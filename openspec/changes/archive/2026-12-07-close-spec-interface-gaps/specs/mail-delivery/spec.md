## MODIFIED Requirements

### Requirement: Button in the HTML part
The HTML part SHALL show the main action of a mail as a link styled as a button, with a label in the weight 600, no underline and corners of 8 px. Inline styles SHALL give it the background `#2f4a5a` and the label `#ffffff`. The section of the style for the dark scheme SHALL give it the background `#9cc3d5` and the label `#0d1b22`. Its colours SHALL depend only on the colour scheme, never on the width of the screen. Its label SHALL reach a contrast of at least 4.5:1 in both schemes.

#### Scenario: Light scheme
- **WHEN** a mail client shows an invitation mail at 390 px or 1280 px in the light scheme
- **THEN** the button "Answer now", in German "Jetzt antworten", has the background `#2f4a5a` and a white label

#### Scenario: Dark scheme
- **WHEN** a mail client that honours the style sheet shows the same mail at 390 px or 1280 px in the dark scheme
- **THEN** the button has the background `#9cc3d5` and the label `#0d1b22`

#### Scenario: Rules of the style
- **WHEN** someone reads the style element of a framed mail
- **THEN** the rule for the button with `#9cc3d5` stands inside the section for the dark scheme, the section for screens up to 480 px names no colour of the button, and the only rule that sets the text colour of the button with `!important` is the rule in the section for the dark scheme that gives its label `#0d1b22`
