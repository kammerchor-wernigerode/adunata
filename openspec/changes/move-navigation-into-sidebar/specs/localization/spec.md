## MODIFIED Requirements

### Requirement: Language of the browser client
Adunata SHALL show the browser client in the language that the browser prefers among the supported languages. A person SHALL be able to switch the language. In the organizer area the switch SHALL be in the account menu, as a radio group that the label "Language", in German "Sprache", names. On every page in the narrow frame it SHALL be a select in the header, with and without a session. While the texts of the chosen language load, the page SHALL stay as it is in the language it had, except that the control for the language SHALL show the chosen one. Choosing the earlier language again SHALL take the choice back. The client SHALL remember that choice on the device. Switching SHALL not change the language stored for the member's mail.

#### Scenario: German browser
- **WHEN** a browser that prefers German opens the client for the first time
- **THEN** the client shows German text

#### Scenario: Unsupported browser language
- **WHEN** a browser that prefers only French opens the client
- **THEN** the client shows English text

#### Scenario: Switch language
- **WHEN** a person switches the client to English and reloads the page
- **THEN** the client still shows English text

#### Scenario: Texts of the chosen language still load
- **WHEN** a person chooses a language and its texts have not loaded yet
- **THEN** the page keeps its texts, its state and its focus until they have loaded

#### Scenario: Choice taken back
- **WHEN** a person in the English client chooses Deutsch and chooses English again before the German texts have loaded
- **THEN** the client stays in English, also after a reload

#### Scenario: Switch language without a session
- **WHEN** a person without a session views the sign-in page
- **THEN** the header shows a language select with Deutsch and English and choosing one switches the client at once

#### Scenario: Switch language on a personal link with a session
- **WHEN** a signed-in organizer opens a personal link
- **THEN** the header shows the language select, and choosing a language switches the client at once

#### Scenario: Switch language in the account menu
- **WHEN** a signed-in organizer chooses Deutsch in the account menu and reloads the page
- **THEN** the client shows German text, the menu marks Deutsch as chosen, the page shows no separate language select and the member's stored language of mail is unchanged

#### Scenario: Name of the language group
- **WHEN** a screen reader reads the language choice in the open account menu of a client in English
- **THEN** the radio group has the accessible name "Language"
