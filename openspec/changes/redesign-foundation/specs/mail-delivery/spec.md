# Spec Delta

## ADDED Requirements

### Requirement: Frame of the HTML part
The HTML part of every mail SHALL be a complete document that states the language of the mail, declares both colour schemes and shows its content on a surface of at most 560 px in the middle of a page colour. The frame SHALL use the colour roles of the pages for the light scheme and, in a mail client that reports a dark scheme, for the dark scheme. On a screen up to 480 px wide the surface SHALL run from edge to edge. The frame SHALL load nothing from a network and SHALL state its sizes in px.

#### Scenario: Language of the document
- **WHEN** Adunata sends a mail to a member whose language is English
- **THEN** the HTML part declares the language `en`

#### Scenario: Dark colour scheme
- **WHEN** a mail client that honours the colour scheme of the device shows a mail in the dark scheme
- **THEN** the page, the surface and the text take the dark values of their roles

#### Scenario: Mail client without style sheets
- **WHEN** a mail client ignores the style sheet of the document
- **THEN** the mail shows the light scheme with its surface as a card and stays readable

#### Scenario: Narrow screen
- **WHEN** a mail client shows a mail on a screen 320 px wide
- **THEN** the mail scrolls only vertically and its surface has no side edges

#### Scenario: Link in the dark scheme
- **WHEN** a mail client shows a mail with a link in the dark scheme
- **THEN** the link has the dark value of the text colour and an underline

#### Scenario: Nothing loaded
- **WHEN** a recipient opens any mail from Adunata
- **THEN** the HTML part refers to no font, image or style sheet on a network

#### Scenario: Entered values stay escaped
- **WHEN** the subject of a mail holds a title with the text `<b>Probe</b>`
- **THEN** the title of the document shows the text as written and the document holds no `<b>` element from it
