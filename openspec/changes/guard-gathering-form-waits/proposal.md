# Proposal

## Why

The form of a gathering waits for the list of projects before a save from a project, and it waits for the server in the step "Check the change". These waits have gaps. A form the organizer already left can still save a gathering and open a page. A failure after a successful save from the step leaves the step stuck with both buttons disabled. After a save that fails, the focus drops to the body of the page, and a second failure in a row shows no reaction.

## What Changes

- A form that the organizer left during a wait sends no save and no check of the join and opens no page. This covers the wait for the list of projects in "Save" and "Save & add another" and every wait of the step "Check the change": opening it, saving from it and loading the check again.
- An answer that arrives while the form is left still shows in the form. An organizer who comes back before the next page opened finds a save the server took named as saved and a step that is usable again, so a second press never stores the gathering twice.
- When something fails after the server took the save from the step with 200, the step closes, the form shows "Something went wrong. Try again." and "Save" has the focus. The form sends exactly one PUT.
- After a save that ends with "Something went wrong. Try again.", the focus lies on the pressed button once it is enabled again.
- After a save from the step that fails and leaves the step open, the focus lies on "Save and add to the project".
- Each press clears the alert region when it starts, so a refusal that repeats shows anew and a screen reader announces it again.
- A new scenario of "Create a gathering from a project" covers an awaited list that lacks the project of origin.
- Tests cover each of these, and three existing tests check the sent requests only once the form is enabled again.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: a left form sends nothing and shows an answer that arrives meanwhile, the step "Check the change" closes after a failure that follows a successful save, a list without the project of origin gains a scenario, the step keeps the focus after a failed save, and a repeated failure of the list shows anew.
- `gatherings`: the focus after a save of the form of a gathering that fails unexpectedly, and the alert region that each press clears.

## Impact

- `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`
- `client/src/routes/_organizer/gatherings/-components/JoinCheckStep.tsx`
- `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx`
- `client/src/routes/_organizer/gatherings/join-check.integration.test.tsx`
- `client/src/routes/_organizer/gatherings/gatherings.integration.test.tsx`
- `client/src/testing/server.ts`, which gains `recordRequests` for the tests
- `client/src/testing/app.tsx`, which gains `pressWithFocusOnBody` for the tests
- No change to the server, the API or the catalogs.
