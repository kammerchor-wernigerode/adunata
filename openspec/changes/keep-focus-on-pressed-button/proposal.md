# Proposal

## Why

The forms of a member, a project and a section and the response form disable their buttons through a disabled `fieldset` while they save, so the browser moves the focus to the body of the page. When the save then fails with "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", the focus stays there, and a person who uses the keyboard or a screen reader has to find the form again. Only the form of a gathering returns the focus to the pressed button today.

## What Changes

- After a save that ends with "Something went wrong. Try again.", the forms of a member, a project and a section and the response form put the focus on the button the person pressed, once it is enabled again. The focus never stays on the body of the page.
- A refused field keeps its focus rule in every form. A refusal with 422 still moves the focus to the first refused field.
- One shared hook moves the focus after a save in all five forms, the form of a gathering included, so a new form gets the rule by using it. The form of a gathering keeps its behaviour.
- Each of the four forms gets a test that presses its button, lets the save fail unexpectedly and asserts the focus on that button.
- Every test that asserts the focus after a save waits for the focus instead of reading it at once.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the form of a member returns the focus to "Save" after an unexpected failure.
- `projects`: the form of a project returns the focus to "Save" after an unexpected failure.
- `ensemble-sections`: the form of a section returns the focus to "Save" after an unexpected failure.
- `responses`: the response form returns the focus to "Save response" or "Save decline" after an unexpected failure.

## Impact

- Client only. No API, data, mail or configuration changes.
- New hook in `client/src/hooks/`.
- `MemberForm.tsx`, `ProjectForm.tsx`, `SectionForm.tsx`, `GatheringForm.tsx` and `client/src/components/ResponseForm.tsx` use it.
- Integration tests of members, projects, sections, gatherings, the join check, the projects field and the pages that hold the response form.
- The row on errors in the table of the user interface in `docs/arc42/08-cross-cutting-concepts.md`.
