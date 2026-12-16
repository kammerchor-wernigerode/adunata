# Proposal

## Why

Names and titles accept control characters. A NUL in the name of a section, in a name of a member, in a text of a gathering or in the comment of a response passes validation, PostgreSQL refuses to store it in `text`, and the route answers with status 500 instead of an error at the field. A line break in the name of a project splits the line "Part of {names}" in the plain text part of every invitation, reminder and cancellation, and the title and places of a gathering stand in the subject and head of the same mails.

## What Changes

- One shared check in the server module `validation` decides whether a text holds a control character its field does not allow. A control character is every character of the Unicode category Cc, as `char::is_control` reports it.
- Fields of one line accept no control character: the name of a section, first name and last name of a member, the title and each place of a gathering and the name of a project.
- Fields of several lines accept line feed, carriage return and tab and no other control character: the description of a gathering, the description of a project and the comment of a response.
- The server refuses such a value with status 422 and the code `invalid` at the field, after the checks for a missing and a too long value. The check reads the value as the server stores it, so after trimming.
- The two NUL checks in `server/src/projects.rs` give way to the shared check.
- The forms of section and member and the response form show "This value is not valid.", in German "Dieser Wert ist ungültig.", for the code `invalid` at a name or at the comment, as the forms of gathering and project already do for their fields.
- A mail address keeps its validation, which already refuses a NUL.
- Stored values stay as they are. No migration changes them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ensemble-sections`: the name of a section refuses control characters, and the form shows the message for an invalid value.
- `member-roster`: first name and last name refuse control characters, the form shows the message for an invalid value, and a mail address with a NUL is refused at the field.
- `gatherings`: title and places refuse control characters, the description refuses every control character except line breaks and tabs.
- `projects`: the name refuses control characters, the description refuses every control character except line breaks and tabs.
- `responses`: the comment refuses every control character except line breaks and tabs on every route that takes it, and the response form shows the message for an invalid value.

## Impact

- Server: `server/src/validation.rs`, `server/src/sections.rs`, `server/src/members.rs`, `server/src/gatherings.rs`, `server/src/projects.rs`, `server/src/responses.rs` and their tests.
- Client: `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx`, `client/src/routes/_organizer/members/-components/memberErrorMessage.ts`, `client/src/components/ResponseForm.tsx` and their tests.
- Documentation: the section "Validation and error handling" in `docs/arc42/08-cross-cutting-concepts.md`.
- No API shape changes. The code `invalid` already exists in `ErrorCode`.
