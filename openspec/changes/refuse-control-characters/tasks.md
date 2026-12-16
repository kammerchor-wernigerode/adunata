# Tasks

## 1. Shared check

- [x] 1.1 Add one `pub` function to `server/src/validation.rs` that tells whether a text holds a control character its field does not allow, with a parameter for fields of several lines, as design decision 12 describes. Verify with unit tests in its `tests` module: NUL, U+001B, U+007F, U+0085 and a line feed are refused in one line, line feed, carriage return and tab are allowed in several lines while NUL and U+0007 are refused, and U+200D is allowed in both.

## 2. Server fields

- [x] 2.1 Use the check for the name in `server/src/sections.rs`. Verify with integration tests for the scenarios of "Control characters in the name of a section", including the NUL that answered 500 before.
- [x] 2.2 Use the check for first name and last name in `server/src/members.rs`. Verify with integration tests for "Control characters in the names of a member" and "Mail address with a NUL".
- [x] 2.3 Use the check for the title, each place and the description in `server/src/gatherings.rs`, with the order of design decision 11 in `places_error`. Verify with unit tests of `places_error` and integration tests for the scenarios of the two gathering requirements.
- [x] 2.4 Replace both NUL checks in `server/src/projects.rs` with the check. Verify with integration tests for the scenarios of the two project requirements.
- [x] 2.5 Use the check for the comment in `ResponseValues::validate` in `server/src/responses.rs`. Verify with one integration test per route, personal link, link of a project and response by an organizer, each sending a NUL and getting 422 with `invalid` at `comment`, and one test that a comment with line breaks and a tab is stored.

## 3. Client messages

- [x] 3.1 Map `invalid` at the name to `error-invalid` in `client/src/routes/_organizer/settings/sections/-components/SectionForm.tsx`. Verify with a client test that a 422 with `invalid` at `name` shows "This value is not valid.".
- [x] 3.2 Map `invalid` at `firstName` and `lastName` to `error-invalid` in `client/src/routes/_organizer/members/-components/memberErrorMessage.ts`. Verify with a test that the field "First name" shows "This value is not valid.".
- [x] 3.3 Map `invalid` at `comment` to `error-invalid` in `client/src/components/ResponseForm.tsx` and keep `response-error-time` for arrival and departure. Verify with a test that a 422 with `invalid` at `comment` shows "This value is not valid." at the comment.
- [x] 3.4 Add a test to `client/src/routes/_organizer/gatherings/-components/fieldMessage.test.ts` that `invalid` at `places` and at `title` gives `error-invalid`. Verify by running it.

## 4. Documentation

- [x] 4.1 Update the section "Validation and error handling" in `docs/arc42/08-cross-cutting-concepts.md` as design.md says. Verify that `python3 dev/markdown_links.py` prints nothing.
