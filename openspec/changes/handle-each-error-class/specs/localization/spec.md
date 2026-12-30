# Spec Delta

## ADDED Requirements

### Requirement: Switch to a language whose texts do not load
When the texts of a chosen language fail to load, the page SHALL stay in the language it had with its state and every input, and the choice SHALL jump back to that language. "Adunata did not answer. Try again in a moment.", in German "Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.", SHALL stand next to the choice in a region with `role="alert"`, in the organizer area above the button of the account menu. The next choice SHALL remove it and SHALL ask for the texts again.

#### Scenario: Texts fail on the sign-in page
- **WHEN** a person in the English client chooses Deutsch and every request for the German texts fails
- **THEN** the page stays in English with what was entered, the select shows English and the text stands next to it

#### Scenario: Texts fail in the organizer area
- **WHEN** an organizer with a changed form chooses the other language in the account menu and its texts fail to load
- **THEN** the form keeps its input, the menu marks the earlier language and the text stands above the button of the account menu

#### Scenario: Second choice
- **WHEN** the person then chooses Deutsch again and the texts load
- **THEN** the page is German and the text is gone

#### Scenario: Reload after the failure
- **WHEN** the texts of the chosen language failed and the person reloads the page
- **THEN** the client shows the earlier language

### Requirement: Texts that do not load at the start
When the texts fail to load as the client starts, it SHALL show its notice in German and in English with the button "Neu laden" and the button "Reload". Each button SHALL load the document again. These are the only texts that the client holds itself.

#### Scenario: Start without texts
- **WHEN** someone opens the client and every request for the texts fails
- **THEN** the page shows the notice in both languages, "Neu laden" with `lang="de"` and "Reload" with `lang="en"`

#### Scenario: Press on a button
- **WHEN** the person presses either button
- **THEN** the browser loads the document again
