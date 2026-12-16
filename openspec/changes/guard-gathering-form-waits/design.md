# Design

## Context

`GatheringForm.tsx` in `client/src/routes/_organizer/gatherings/-components/` holds every wait this change touches.

- `ticksToSend` awaits `projectsQuery.refetch({ cancelRefetch: false })` and then either sends the save or sets the alert. It never checks whether the form is still mounted, and the fetch goes on after the form is gone.
- `openStep`, `saveFromStep` and `checkAgain` await `checkJoin` or `changeGathering` and then send a PUT, open the step or navigate, again without a check.
- `settle` awaits five invalidations and then navigates or resets the form. `saveFromStep` calls it after a 200 outside of `finished`, so a throw there leaves the step with `pending: true` and no message.
- The `fieldset` around the whole form is disabled while `isSubmitting`, and "Cancel" lies inside it. A disabled `fieldset` disables every descendant, and a child cannot opt out.
- `focusAfterSave` holds the id of an element that the effect on `isSubmitting` and `step` focuses once the save ends. Only a refused field and "Back to the form" set it. "Save & add another" has no id.
- `save` clears `refusal` before it sends. `ticksToSend` sets it without a clear, so a second failure of the list renders nothing new.
- `ResponseForm.tsx` in `client/src/components/` and `ChoiceStep.tsx` in `client/src/components/invite/` guard such waits with a ref `mounted` that an effect sets to `true` and its cleanup sets to `false`.

## Goals / Non-Goals

**Goals:**
- A left form sends nothing and opens nothing after any wait.
- The step never hangs after a successful save.
- "Cancel" leaves a save that waits for the list.
- The focus never drops to the body of the page after an unexpected failure, and each failure shows anew.

**Non-Goals:**
- A limit for any wait.
- Any change to another form.
- Any change to the server, the API or the catalogs.

## Decisions

### Decisions of the issue and of intake

These stand as the issue and intake gave them.

- A form that the organizer left during a wait sends nothing and opens no page, for the wait for the list of projects and for every wait of the step "Check the change".
- A failure after a successful save from the step closes the step and shows "Something went wrong. Try again." The step never opens again with an enabled "Save and add to the project", and the form sends one PUT.
- "Cancel" works while "Save" waits for the list of projects. It leaves the form, and nothing is saved.
- After a save that ends with "Something went wrong. Try again.", the focus lies on the pressed button, never on the body of the page. Intake chose the button over the alert.
- Each refusal shows anew. A second failed press clears the alert before it sets it again.
- "Create a gathering from a project" gains a scenario for an awaited list that lacks the project of origin.
- Tests cover each decision. The three tests the issue names check the sent requests only once the form is enabled again, and the last of them also checks the title and the address.
- A limit for the wait and a fix in any other form are out of scope.

### Guard by the path of the form

The form keeps its path in a ref, set by its effect and cleared by its cleanup, as `ResponseForm.tsx` clears its ref `mounted`. The form counts as left when `router.latestLocation` names another path. The router sets that location as soon as a navigation starts, because the routes `/gatherings` and `/projects/$projectId` have loaders and the router keeps the form mounted while the loader of the next page runs. A list that arrives in that window would otherwise still send the save. A navigation that goes back to the form before the next page opened sets the location back, so the form is no longer left and a later save shows its result. A flag that only a navigation sets would stay set in that case and swallow every later save. The navigations of the form itself come after its last await, so they never meet the guard. Each continuation after an awaited request or refetch returns at once when the form was left. A press of "Save", "Save & add another" or "Save and add to the project" while the next page loads sends nothing either. That covers `ticksToSend` after the refetch, `openStep` after `checkJoin` and after `changeGathering`, `saveFromStep` after `changeGathering`, `checkAgain` after `checkJoin`, and `settle`.

`settle` still runs its invalidations for a left form when the server took the save, so the lists of gatherings and projects are not stale. It returns after the invalidations and before `startNext` or any `navigate`. The guard therefore stops saves and checks of the join, not the refetches that the invalidations start. For a 401 or a refusal it returns before it navigates or sets state.

An `AbortController` was the other candidate. It would also abort a request already sent, but a save the server took should still refresh the caches, and aborting a write leaves its outcome unknown. The ref follows the precedent in two components and needs no plumbing into the generated client.

Not architecturally significant, because neither an operator nor a running instance notices how a component guards its own continuations.

### "Cancel" outside the disabled `fieldset`

The `fieldset` that `isSubmitting` disables wraps the fields only. The row of buttons and the alert region stay in the same `FieldGroup` after it, so the `display: contents` of the `fieldset` keeps the layout as it is. "Save" and "Save & add another" keep their own `disabled={isSubmitting}`. "Cancel" gets `disabled` while `isSubmitting` holds and the form does not wait for the list of projects. A state `waitingForList` is `true` from the start of the awaited refetch in `ticksToSend` until it returns.

"Cancel" is enabled only during this wait. Once the form sent the POST, a "Cancel" would leave a form whose save still lands, which is what the guard against a left form prevents for every other case.

Not architecturally significant, because it is the behaviour of one control on one page.

### Focus on the pressed button

The focus goes to the pressed button, as intake settled. `submit(addAnother)` records which button was pressed. "Save & add another" gets the id `${id}-save-next`. Wherever the form sets "Something went wrong. Try again." after a press, it also sets `focusAfterSave` to the id of the pressed button, so the existing effect focuses it once `isSubmitting` ends. A single local function that sets the text and the focus target replaces the bare `setRefusal(translate('error-unexpected'))` calls of the save path. A refusal with 422 keeps setting `focusAfterSave` to the first refused field, and a field wins over the button when both are set.

After the failure that closes the step the pressed button is gone, so the focus goes to "Save", as after "Back to the form".

Not architecturally significant, because the focus inside one form is no concern of an operator or an instance.

### Each press clears the alert

`submit` calls `setRefusal('')` before `form.handleSubmit`, synchronously in the event. React commits that render with the disabled form before any awaited result sets the text again, so the alert region empties and a new `Alert` element appears. The clear in `save` becomes redundant and goes. A test checks that the `Alert` element after the second failure is not the element of the first, which holds only when the region emptied in between.

A changing `key` on the `Alert` was considered. It would replace the node without the empty state the issue asks for, so the plain clear wins.

Not architecturally significant, for the same reason as the focus.

### Failure after a 200 from the step

`saveFromStep` wraps its call of `settle` after a 200 in `finished`. When it reports a failure and the form is still mounted, the step closes, the alert shows "Something went wrong. Try again." and `focusAfterSave` points at "Save". The step is never shown again for this save, so the form sends one PUT.

The issue names a failed invalidation as the example. `invalidateQueries` does not reject by default when a refetch fails, so the test makes a step after the 200 throw on purpose, for example with `vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error())` set right before the press.

Not architecturally significant, because it is error handling inside one component.

### Header link "Gatherings" in the tests of a left form

The issue leaves the form through "Projects" in the header. The header holds "Gatherings" and "Members", so the tests leave through "Gatherings". No page outside the forms observes the list of projects, and the query function passes its abort signal on. Without an observer, TanStack Query aborts the fetch once the form unmounts, and the unguarded code would never send the POST. The tests that leave during the wait for the list therefore keep a `QueryObserver` on `getListProjectsQueryOptions()` subscribed, as another page that observes the same query would.

### Focus in the step after a failed save

The decision about the focus names every save that ends with "Something went wrong. Try again.", and the step loses the focus the same way when both of its buttons were disabled. `JoinCheckStep.tsx` moves the focus to "Save and add to the project" when a save ends with an error and the step stays open. This covers a 500, a save that reached no server and a refusal with `changed`.

Not architecturally significant, for the same reason as the focus in the form.

### Other forms

`MemberForm.tsx`, `ProjectForm.tsx` and `SectionForm.tsx` disable their submit button through their `fieldset` while they save, set "Something went wrong. Try again." after an unexpected failure and set `focusAfterSave` only for a refused field. They lose the focus in the same way. They stay unchanged here, and the builder files a new issue that names them.

## Risks / Trade-offs

- A guard that misses one continuation still saves for a left form. Mitigation: the tests release the held answer after the organizer left and assert no save, one per wait.
- Moving the buttons out of the `fieldset` could change the spacing of the form. Mitigation: the `fieldset` stays `display: contents` inside the same `FieldGroup`, so the flex gaps stay as they are.
- A test that asserts no request can pass without the guard when it asserts before the unguarded continuation would have sent. Mitigation: each test records requests when `fetch` is called, waits past the point where the released answer has settled, and is first run against the code without the guard, where it must fail.
- jsdom may keep `document.activeElement` on a button that became disabled, where a browser moves the focus to the body. A focus test could then pass without the fix. Mitigation: the same red first rule. jsdom keeps the focus there, so each focus test presses the button with the focus on the body, where a browser leaves it once the button is disabled. Some failures come without any wait, so there is no held answer during which a test could move the focus.
- The header link can only rely on the subscription to the router. A navigation that the router does not announce would slip past it. No such navigation exists in the organizer pages.

## arc42

No section of `docs/arc42/` changes. The change concerns the behaviour of one form, and no concept, building block or runtime scenario there describes it.
