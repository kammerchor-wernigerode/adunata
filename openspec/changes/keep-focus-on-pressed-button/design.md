# Design

## Context

See proposal.md for the problem. Five forms move the focus after a save, each in its own way:

- `MemberForm.tsx`, `ProjectForm.tsx` and `SectionForm.tsx` keep a ref with the name of a refused field and call `form.setFocus` in an effect once `isSubmitting` turns false. They set no target for an unexpected failure.
- `GatheringForm.tsx` keeps a ref `focusAfterSave` with an element id and a ref `pressed` with the id of the pressed button, `${id}-save` or `${id}-save-next`. Its effect focuses the element once `isSubmitting` is false and the step "Check the change" is closed. Besides fields it targets `${id}-projectIds-error` and `${id}-save` after `backToForm` and `failAfterSave`.
- `client/src/components/ResponseForm.tsx` has no react-hook-form. It keeps `busy` in state, ends it with `flushSync` and then focuses the first refused field at once. It sets no target for `found.form`.

`useSubmission` in `client/src/hooks/` runs requests of single controls. None of the five forms uses it, and it invalidates the session on each failure.

## Goals / Non-Goals

**Goals:**
- One hook that every form uses to move the focus after a save, with the pressed button as the target of an unexpected failure.
- The form of a gathering moves to the hook and keeps its behaviour.

**Non-Goals:**
- No change to how the forms send, disable or show alerts.
- Dialogs, the withdraw periods and the texts of alerts stay as they are. A refusal that `DeleteMember` reports through `onRefused` moves no focus.

## Decisions

### A new hook, not a part of `useSubmission`

The shared way is a new hook in `client/src/hooks/`, for example `useFocusAfterSave`. It settles the open question of the issue. Folding the rule into `useSubmission` would make the five forms adopt its pending state and its check of the session, which changes how they save. The hook only owns the focus.

Not architecturally significant, because neither an operator nor a running instance notices which hook moves the focus.

### Contract of the hook

The hook takes a flag `busy` that is true while the form must not take the focus. It keeps one element id as the target, and once `busy` is false it focuses that element by id and clears the target. It offers three calls:

- record the pressed button by its id, at the start of each press;
- name a refused field or another element by its id as the target;
- point the target at the pressed button after an unexpected failure, unless a target is already set.

When the target is missing from the page, as a field that the form does not show, the hook focuses the pressed button instead. It moves the focus only while the focus lies on the body or inside the form of the target. A person who moved on to another form during the save, such as another card of the page of a project, keeps the focus there. Every target therefore sits inside a `<form>`, and a target outside one never takes the focus.

A refused field therefore wins over the button. A form passes `isSubmitting` as `busy`. The form of a gathering passes `isSubmitting || step !== undefined`, and `ResponseForm` passes its `busy`. Every form gives its save buttons a stable id built from `useId`, as the form of a gathering does. Fields are focused by their id `${id}-${name}`, which every field of the four forms already carries, so `form.setFocus` goes.

Not architecturally significant, for the reason above.

### Every path to "Something went wrong. Try again." targets the button

Each place that sets the text of `error-unexpected` without a refused field also points the target at the pressed button. That covers a thrown error, a status other than 200, 201, 401 and 422, the 422 of `ProjectForm` that names no field of the form and the `failed` result of `ResponseForm`. In `ResponseForm`, a refusal whose error lands only on `form` targets the button as well, because no field takes the focus then. `MemberForm` shows the message of an unknown field in its alert region without a field to focus. It targets the button there too, so the focus never stays on the body.

Not architecturally significant, for the reason above.

### Enter in a field counts as a press of the submit button

A save started with Enter in a field returns the focus to the submit button, as the form of a gathering does with "Save" today. The pressed button starts as the submit button and changes only for "Save & add another".

Not architecturally significant, for the reason above.

### Tests wait for the focus

The new tests press the button with `pressWithFocusOnBody` from `client/src/testing/app.tsx`. The test environment does not blur a button when its `fieldset` becomes disabled, so a plain click would leave the focus on the button and pass without the fix. Every assertion of the focus after a press of a save button reads it inside `waitFor`.

Not architecturally significant, because tests are development tooling.

## arc42

`docs/arc42/08-cross-cutting-concepts.md`, section User interface: the row on a field with an error names the hook and gains that after an unexpected failure of a save the focus returns to the pressed button, unless the person moved it out of the form. No other section changes. The change drafts no decision record.

## Risks / Trade-offs

- [`ResponseForm` focuses now in an effect instead of right after `flushSync`] → its tests of the focus after a refused field wait for the focus.
- [A form that sets the alert but forgets the hook call] → the new test per form fails, and the hook names the one call that a new form needs.
