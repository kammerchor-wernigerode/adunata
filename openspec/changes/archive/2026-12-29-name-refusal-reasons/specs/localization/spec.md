# Spec Delta

## ADDED Requirements

### Requirement: Shown message after a switch of the language
A message, a notice or an error that is on the page SHALL change its language together with the page. It SHALL keep its place, its values and the focus.

#### Scenario: Errors of the response form
- **WHEN** a member with a German interface saves a response without the required answers and switches to English
- **THEN** every error at a field reads in English

#### Scenario: Moved departure
- **WHEN** the response form states in German that the departure moved to a later day and the member switches to English
- **THEN** the note and the day in it read in English

#### Scenario: Refusals of the forms of an organizer
- **WHEN** the form of a gathering, a member, a project, a section or a group of settings shows a refusal at a field or in its alert region and the organizer switches the language
- **THEN** the refusal reads in the chosen language and still names the same conflict, such as the name that is taken

#### Scenario: Deleted project
- **WHEN** the form of a gathering names a project that no longer exists and the organizer switches the language after the list of projects has loaded again
- **THEN** the message reads in the chosen language and still names the project

#### Scenario: Notices after an action
- **WHEN** the page states that a section moved, that a member was taken back, that mails went out or that a link was revoked and the organizer switches the language
- **THEN** the notice reads in the chosen language

### Requirement: Text for every reason of the server
The German and the English catalog SHALL each hold a text for every reason with which the server can refuse a request. No reason SHALL share the text of a failure without a reason.

#### Scenario: Every reason in both languages
- **WHEN** each code that the OpenAPI document lists for a refusal is turned into a text in German and in English
- **THEN** each text comes from the catalog of that language and is not a text for a failure without a reason
