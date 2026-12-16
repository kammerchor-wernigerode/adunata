## ADDED Requirements

### Requirement: Control characters in the comment
Adunata SHALL refuse a response whose comment, after trimming, holds a control character of the Unicode category Cc other than line feed, carriage return and tab. It SHALL answer with status 422 and the code `invalid` at the field `comment` and store nothing, after `tooLong`. The rule SHALL hold on the personal link of a gathering, the link of a project and the response an organizer enters for a member.

#### Scenario: NUL through the personal link
- **WHEN** a member declines through the personal link with a comment that holds U+0000 between two words
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and stores no response

#### Scenario: NUL through the link of a project
- **WHEN** an asked member declines a gathering through the link of a project with a comment that holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and stores no decline

#### Scenario: NUL entered by an organizer
- **WHEN** an organizer enters a response for a member with a comment that holds U+0000
- **THEN** Adunata answers with status 422 and the code `invalid` at the field `comment` and keeps the stored response

#### Scenario: Line breaks and tabs are kept
- **WHEN** a member saves a comment with a carriage return, a line feed and a tab between words
- **THEN** Adunata stores the comment with them

### Requirement: Message for an invalid comment
When the server refuses the comment with the code `invalid`, the response form SHALL show "This value is not valid.", in German "Dieser Wert ist ungültig.", at the field "Comment (optional)", in German "Kommentar (freiwillig)". An `invalid` at the arrival or the departure SHALL keep its message about the time.

#### Scenario: Invalid comment
- **WHEN** a member saves a response and the server refuses the comment with the code `invalid`
- **THEN** the field "Comment (optional)" has `aria-invalid="true"` and shows "This value is not valid.", in German "Dieser Wert ist ungültig."

#### Scenario: Invalid time keeps its message
- **WHEN** the server refuses the arrival with the code `invalid`
- **THEN** the form shows "Choose a time within the days of the gathering in steps of 30 minutes." at the arrival
