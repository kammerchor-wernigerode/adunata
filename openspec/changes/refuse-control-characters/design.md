# Design

## Context

Each module validates its own input in a function `validate` that returns `FieldError`s from `server/src/validation.rs`. Sections, members and gatherings check only for a missing and a too long value. `server/src/projects.rs` refuses NUL in name and description with `ErrorCode::Invalid`. `ResponseValues::validate` in `server/src/responses.rs` checks the comment only for its length, and all three routes that take a comment (personal link, link of a project, response by an organizer) call it after `normalized`. PostgreSQL stores no NUL in `text`, so such a value ends in status 500. `server/src/configuration.rs` already defines a control character through `char::is_control` for the name of the ensemble.

In the client, `fieldMessage.ts` of the gathering form and `ProjectForm.tsx` map `invalid` to `error-invalid`. `SectionForm.tsx` and `memberErrorMessage.ts` map `invalid` at a name to `error-unexpected`. `ResponseForm.tsx` maps every `invalid` except at `freeSeats` to `response-error-time`.

## Goals / Non-Goals

**Goals:**
- One check in `server/src/validation.rs` that every field of the issue uses.
- No value an organizer sends in one of these fields ends in status 500.

**Non-Goals:**
- Other limits of the fields, such as their length.
- Changing stored values.
- The sign-in route. It looks up the mail address and answers 202 whether or not the lookup fails, so a NUL there never reaches the organizer as status 500.
- A client-side check. The server checks every value, as the arc42 concept says.

## Decisions

Decisions of the issue, kept as they are:

1. A field of one line accepts no control character. That holds for the name of a section, first name and last name of a member, the title and each place of a gathering and the name of a project. The server refuses such a value with status 422 at the field, with the error the field uses for an invalid value.
2. A field of several lines accepts line breaks and tabs and no other control character. That holds for the descriptions of a gathering and of a project.
3. A mail address keeps the validation it has.
4. No value of an organizer leads to status 500.
5. One shared check serves every field, so that a new field gets the rule by using it.
6. Stored values stay as they are. No migration changes them.

Decisions of intake and of this design:

7. **Control character means Unicode category Cc**, as `char::is_control` reports it: U+0000 to U+001F, U+007F and U+0080 to U+009F. This matches the rule for the name of the ensemble in `server/src/configuration.rs`. Format characters such as U+200D stay allowed. Alternative: also refuse category Cf. Rejected, because a zero width joiner is part of some names and emoji. U+2028 line separator and U+2029 paragraph separator are categories Zl and Zp and stay allowed too. They are no control characters, which the issue names, and PostgreSQL stores them, so they never lead to status 500. Alternative: refuse them in fields of one line. Rejected for this change, because it widens the rule beyond the issue. A consumer that breaks a line there is a matter of its own.
8. **Line breaks are line feed and carriage return.** A field of several lines allows U+000A, U+000D and U+0009. U+0085 (next line) is Cc and stays refused, like the other C1 characters.
9. **The comment of a response is a field of several lines.** It reaches the same status 500, which the issue names as the condition to include texts of members.
10. **The check reads the trimmed value**, the value the server stores. A line break at the end of a name that trimming removes is no error.
11. **Code `invalid`, after `required` and `tooLong`.** Every field keeps its present order and adds `invalid` after the length check. For places it comes after `required`, `tooMany` and `tooLong` and before `comma` and `duplicate`, so a place with a control character never reports a duplicate. Places report it at the field `places`, as their other errors do.
12. **Shape of the shared check.** One `pub` function in `server/src/validation.rs` that takes the text and whether the field allows several lines and tells whether the text holds a forbidden control character. Each `validate` calls it. A concrete `bool` parameter is enough, no trait or enum. The two NUL checks in `server/src/projects.rs` give way to it.
13. **Message.** Section, member and response form show `error-invalid`, "This value is not valid.", in German "Dieser Wert ist ungültig.", for `invalid` at a name or at the comment, as the gathering and project forms already do. The response form keeps `response-error-time` for `invalid` at arrival and departure and `response-error-free-seats` at `freeSeats`. Alternative: a new catalog entry for the comment. Rejected, because `error-invalid` fits and the redesign prototype of the response page has no text for it.
14. **Mail address.** `lettre::Address` already refuses a NUL in the local part and in the domain, so `members.rs` needs no change there. An integration test pins it.

None of these decisions is architecturally significant, so no decision record is drafted. A running instance does notice them. It used to refuse only a NUL in the name and description of a project and failed with status 500 on a NUL elsewhere, while it stored line feeds, tabs and ESC. Now it refuses all of them in the fields above. ADR 0001 calls a decision significant when it affects the structure, quality attributes, dependencies, interfaces or construction techniques of Adunata. Decisions 1, 2, 7, 8, 9 and 10 set which values a field accepts. That is behaviour of each capability, which its spec holds. Decisions 3, 6 and 14 keep what exists. Decision 4 is the rule the arc42 concept already states, that the server answers invalid input with status 422. Decision 11 uses the existing code `invalid` and the existing order of errors, so the interface keeps its shape. Decisions 5 and 12 add one function to the module `validation` and no module, dependency or technique, and the arc42 concept names it. Decision 13 reuses an existing message.

## arc42

- `docs/arc42/08-cross-cutting-concepts.md`, section "Validation and error handling": add that text fields of the HTTP API refuse control characters through the shared check of the module `validation`, fields of several lines except line breaks and tabs, with the code `invalid`.

## Risks / Trade-offs

- [A stored value with a control character can no longer be saved unchanged] → The form shows the message at the field, and the organizer removes the character. The issue accepts this.
- [A future text field forgets the check] → The arc42 concept names the shared check, so a new field finds it.
