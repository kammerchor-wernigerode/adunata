# Tasks

## 1. Hook and the form of a gathering

- [x] 1.1 Add the hook of design.md in `client/src/hooks/` and verify that `pnpm run build` and `pnpm run lint` pass
- [x] 1.2 Move `GatheringForm.tsx` to the hook, with `isSubmitting || step !== undefined` as `busy`, and verify that every test in `gatherings.integration.test.tsx`, `projects-field.integration.test.tsx` and `join-check.integration.test.tsx` passes unchanged
- [x] 1.3 Wrap each focus assertion after a press of a save button in `waitFor`: lines 364, 447, 645, 667, 829 and 877 of `gatherings.integration.test.tsx`, lines 375, 399 and 419 of `projects-field.integration.test.tsx` and line 450 of `join-check.integration.test.tsx`, and verify that the tests pass

## 2. Form of a member

- [x] 2.1 Use the hook in `MemberForm.tsx` for refused fields and for every path to "Something went wrong. Try again.", and give "Save" an id
- [x] 2.2 Add tests to `members.integration.test.tsx` for the scenarios "Failed save" and "Failed save of a change" of `member-roster`, pressing with `pressWithFocusOnBody` and waiting for the focus, and verify that they fail without 2.1 and pass with it

## 3. Form of a project

- [x] 3.1 Use the hook in `ProjectForm.tsx` for refused fields and for every path to "Something went wrong. Try again.", the 422 without a field of the form included, and give "Save" an id
- [x] 3.2 Add tests to `projects.integration.test.tsx` for the scenarios "Failed save" and "Refusal without a field of the form" of `projects`, pressing with `pressWithFocusOnBody` and waiting for the focus, and verify that they fail without 3.1 and pass with it

## 4. Form of a section

- [x] 4.1 Use the hook in `SectionForm.tsx` for the refused name and for every path to "Something went wrong. Try again.", and give "Save" an id
- [x] 4.2 Add a test to `sections.integration.test.tsx` for the scenario "Failed save" of `ensemble-sections`, pressing with `pressWithFocusOnBody` and waiting for the focus, and verify that it fails without 4.1 and passes with it

## 5. Response form

- [x] 5.1 Use the hook in `client/src/components/ResponseForm.tsx` with `busy`, for refused fields and for a failure that only `found.form` holds, and give the save button an id
- [x] 5.2 Wrap the focus assertions at lines 525, 572, 741 and 871 of `client/src/routes/invitation/invitation.integration.test.tsx` in `waitFor` and verify that they pass
- [x] 5.3 Add tests to `invitation.integration.test.tsx` for the scenarios "Failed save" and "Failed save of a decline" of `responses`, and to `client/src/routes/_organizer/gatherings/$gatheringId/invitations/$invitationId/invitation.integration.test.tsx` for "Failed save on a member's behalf", pressing with `pressWithFocusOnBody` and waiting for the focus, and verify that they fail without 5.1 and pass with it
- [ ] 5.4 Let the hook keep a focus that lies outside the form of its target and fall back to the pressed button when the target is missing, add tests to `client/src/routes/project/project.integration.test.tsx` for the scenario "Focus moved on during the save" and for a failed save of a card, add a test to `members.integration.test.tsx` for a refused field that a new member's form does not show, and verify that they fail without the change and pass with it

## 6. Documentation

- [x] 6.1 Extend the row on a field with an error in the section User interface of `docs/arc42/08-cross-cutting-concepts.md` with the hook and the focus on the pressed button after an unexpected failure, and verify that `python3 dev/markdown_links.py` prints nothing
