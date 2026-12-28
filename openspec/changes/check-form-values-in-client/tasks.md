# Tasks

## 1. Rules of the server

- [x] 1.1 Hold with a unit test of the text rules of Planning and Roster that a character outside the Basic Multilingual Plane counts as one. Verify that a text at the limit in U+1D11E passes and one more is refused.
- [x] 1.2 Refuse a departure equal to the arrival in the domain of Participation with the refusal that a departure before the arrival gets. Verify with a unit test of the domain and with integration tests for the scenarios "Leave at the time of arrival", "Stored response with equal times" and "Stored equal times saved again".
- [x] 1.3 Describe in the section "Validation and error handling" of `docs/arc42/08-cross-cutting-concepts.md` that client and server count a length in characters after trimming. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Limits in the OpenAPI document

- [x] 2.1 Hold the two patterns for control characters of `design.md` and the functions that build the schema of a text once in the crate `web`. Make the limits of the domains public constants and pass them to these functions in the request types of a gathering, a member, a project, a section and a response. Name the trimming in the description of each text field. Verify that the document from `cargo run -- openapi` holds each limit.
- [x] 2.2 Add one test of the binary that reads the document and compares the ranges of the beds and of the free seats with the constants of the domain. Verify that it fails when a literal of an annotation changes.
- [x] 2.3 Add a test of the binary that gives each character of U+0000 to U+00A0 to the value object of each text field and compares the outcome with what the pattern of the document predicts. Verify that it passes.
- [x] 2.4 Regenerate `client/openapi.json` and the code under `client/src/api/generated/`. Verify that `cargo test --bins -- api::integration::the_client_holds_the_current_document` and `pnpm run check:generated` pass and that `api.zod.ts` holds the limits of a title, a name and a description.
- [x] 2.5 Describe in the same section of `docs/arc42/08-cross-cutting-concepts.md` that the request types carry the limits and the patterns in the document and that a test holds them equal to the domain. Verify that `python3 dev/markdown_links.py` prints nothing.

## 3. Shared resolver of the client

- [x] 3.1 Add the function in `client/src/lib/` that takes a generated schema and returns a resolver built on `zodResolver`, which trims every text with `trimmed` before the check and gives each issue the code of the table in `design.md`, with a code per field for a number outside its range. Verify with unit tests for each row of the table, for an issue inside a list, for a text with the white space U+0085 at its end and that `pnpm run lint` passes the rule `structure/imports`.
- [x] 3.2 Extend `client/src/api/contract.test.ts` with the limits of the body of a gathering, a member, a project, a section and a response, each at the limit and one above it. Verify that it passes and fails when a limit leaves the document.
- [x] 3.3 Describe in the section "Validation and error handling" where the client takes its rules from and that the settings and the request for a sign-in link double their rules by hand. Verify that `python3 dev/markdown_links.py` prints nothing.

## 4. Forms on React Hook Form

- [x] 4.1 Use the shared resolver in the form of a project. Verify with integration tests for the scenarios of the added requirement of the delta of `projects` and, once for all forms, for the scenarios of "Check of a form before the request", "Rule that only the server knows", "Moment of a field error", "Field error after a correction" without its scenario on two fields and "Length of a text" of `user-interface`. Each test asserts that no request goes out and where the focus is.
- [x] 4.2 Use the shared resolver in the form of a section. Verify with integration tests for the scenarios of the delta of `ensemble-sections`.
- [x] 4.3 Use the shared resolver in the form of a member, extended by the role and by the check of the at sign, keep the check of refused characters and let the role name the field for an active member as its partner. Verify with integration tests for the scenarios of the delta of `member-roster`, including an address that only the server refuses, and that the message at the role goes away when the organizer ticks the active member.
- [x] 4.4 Use the shared resolver in the form of a gathering, keep its checks of days and deadline as rules that extend the schema, leave commas and duplicates to the field of the places and let the first day check the last day and the deadline again. Verify with integration tests for the scenarios of the delta of `gatherings` and for the scenario "Rule over two fields" of `user-interface`, that an empty day still shows the message for a required day and that the existing tests of the form pass.

## 5. Other forms

- [x] 5.1 Check the body of the response form with the generated schema and the same codes after its own checks, add the check of the step of 30 minutes and check again on each change after a refused submit. Verify with integration tests for the scenarios of the two added requirements of the delta of `responses` and that 9 free seats and 0 beds still show the messages they show today.

## 6. Required and optional fields

- [x] 6.1 Give every field that a form refuses when empty `aria-required="true"`, except a button that opens a calendar and replace each native `required` by it. Verify with one test per form that asserts the scenarios of the requirement "Required state of a field".
- [x] 6.2 End the label of every field that a form with a required field accepts empty in "(optional)", in German "(freiwillig)", in both catalogs. These are at least the description of a project, the description of a gathering and the deadline for responses. Verify with tests for the scenarios of the requirement "Mark of an optional field" and of the changed requirement "Form of a project", and that every test that finds one of these fields by its label passes.

## 7. Whole change

- [ ] 7.1 Let CI run every check on the pull request. Verify that it passes.
- [x] 7.2 Run `openspec validate check-form-values-in-client --strict`. Verify that it reports no issue.
