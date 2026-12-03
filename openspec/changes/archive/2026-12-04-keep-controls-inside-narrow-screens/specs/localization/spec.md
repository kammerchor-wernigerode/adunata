## ADDED Requirements

### Requirement: Language select of the header at enlarged text
The language select in the header of a page without navigation SHALL show the full name of the chosen language when the text is enlarged. Where the row of the header lacks the space, label and select SHALL move to a line of their own.

#### Scenario: Sign-in in German at 390 px and 200 %
- **WHEN** a person without a session views the sign-in page in German at 390 px with the text enlarged to 200 %
- **THEN** the select shows "Deutsch" without clipping, its content is no wider than the select itself and the page scrolls only vertically

#### Scenario: Sign-in in English at 390 px and 200 %
- **WHEN** a person without a session views the sign-in page in English at 390 px with the text enlarged to 200 %
- **THEN** the select shows "English" without clipping and the page scrolls only vertically
