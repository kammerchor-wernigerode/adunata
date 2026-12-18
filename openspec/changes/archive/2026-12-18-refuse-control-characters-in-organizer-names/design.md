## Context

`load_first_organizer` in `server/src/configuration.rs` trims the two names of the first organizer and reports a name that is empty as `Problem::RequiredWith`. `load_ensemble_name` right above it refuses a control character as `Problem::Malformed`, which joins the list of problems that ends the start with status 78. The handlers of the HTTP API refuse control characters through `holds_control_character` in `server/src/validation.rs`. `members.rs` uses it with `several_lines` set to `false` for the first and the last name, so a first organizer with a tab or a line break in a name cannot be saved in the member form.

## Goals / Non-Goals

**Goals:**
- The configuration refuses the same names that the member form refuses.

**Non-Goals:**
- A length limit for the names of the first organizer. The issue asks only for control characters.
- A check of control characters in the forms of the client before the request. The issue puts it out of scope.
- A change to members that are already stored.

## Decisions

- **Refuse at start-up, as for the name of the ensemble.** The issue decides this. A name with a control character becomes a `Problem::Malformed` of its setting, so it joins every other problem and Adunata exits with status 78 before it touches the database. The alternative, to strip or replace the characters, would store a name the operator did not write.
- **Reuse `holds_control_character(name, false)`.** The names end up in the member, and the member form checks them with this function. Using the same function keeps the two rules from drifting apart. `holds_control_character` is already `pub` in the module `validation`, so no visibility changes. The name of the ensemble keeps its own rule with `char::is_control`, because it also checks a length and this change does not touch it.
- **Check after trimming, and keep the empty case first.** The trimmed name is what gets stored, so a line break at an end is dropped and passes, as in the member form. A name that is empty after trimming is reported as required with the mail address and is not checked further.
- **Check the names only when the mail address is set.** Without the mail address Adunata ignores both names today and creates no first organizer, and an empty name is only required with the mail address. A name that is never stored cannot break a member form, so it needs no check either. The check therefore runs where the names are read today, after the mail address is known.
- **Expected text of the problem.** The message reads `ADNT_BOOTSTRAP_ORGANIZER_FIRST_NAME must be a name without control characters`, and the same for the last name. This follows the form of the message for `ADNT_ENSEMBLE_NAME`.
- **The PUT test of projects needs no spec change.** The requirement "Control characters in the name of a project" of the capability `projects` already says that Adunata stores nothing. The test proves it for a change, as `control_characters_in_the_name` in `server/src/sections.rs` does for sections. It sends a name with a control character to `PUT /api/projects/{id}`, expects status 422 with the code `invalid` at the field `name`, and then reads the project back with its name and description unchanged.

None of these decisions is architecturally significant as ADR 0001 defines it. An operator notices the refusal at start-up, but it applies an existing rule of validation to two more settings and changes no structure, so it needs no record.

### arc42

- In `docs/arc42/08-cross-cutting-concepts.md`, the section "Validation and error handling" names the name of the ensemble as the only setting from the configuration that refuses control characters. It also names the names of the first organizer, which use the shared check.
- In `docs/arc42/05-building-block-view.md`, the row of the module `configuration` lists only `localization` among the modules it uses. It also lists `validation`. The row of `validation` names the shared check for control characters among its responsibilities and its interface, so the dependency has a stated reason.

## Risks / Trade-offs

- [An instance that already runs with such a name no longer starts after the update] → The message names the setting, and `docs/operating/configuration.md` names the rule. The fix is to edit the setting. The stored member stays as it is. The check runs at every start while the mail address is set, also once an organizer exists, because the configuration cannot know whether one exists. `docs/operating/installation.md` says so in its section on the first organizer.
