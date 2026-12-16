# Design

## Context

`GatheringForm.tsx` in `client/src/routes/_organizer/gatherings/-components/` holds every wait this change touches.

- `ticksToSend` awaits `projectsQuery.refetch({ cancelRefetch: false })` and then either sends the save or sets the alert. It never checks whether the form is still mounted, and the fetch goes on after the form is gone.
- `openStep`, `saveFromStep` and `checkAgain` await `checkJoin` or `changeGathering` and then send a PUT, open the step or navigate, again without a check.
- `settle` awaits five invalidations and then navigates or resets the form. `saveFromStep` calls it after a 200 outside of `finished`, so a throw there leaves the step with `pending: true` and no message.
- The `fieldset` around the whole form is disabled while `isSubmitting`, and every button lies inside it.
- `focusAfterSave` holds the id of an element that the effect on `isSubmitting` and `step` focuses once the save ends. Only a refused field and "Back to the form" set it. "Save & add another" has no id.
- `save` clears `refusal` before it sends. `ticksToSend` sets it without a clear, so a second failure of the list renders nothing new.
- `ResponseForm.tsx` in `client/src/components/` and `ChoiceStep.tsx` in `client/src/components/invite/` guard such waits with a ref `mounted` that an effect sets to `true` and its cleanup sets to `false`.

## Goals / Non-Goals

**Goals:**
- A left form sends nothing and opens nothing after any wait.
- The step never hangs after a successful save.
- An organizer who comes back before the next page opened finds the form as the answers left it and never stores a gathering twice.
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
- The issue asked that "Cancel" work while "Save" waits for the list of projects. That no longer stands. "Cancel" stays disabled during that wait, as the requirement "Form while it saves" of `user-interface` asks of every button during a save. The form keeps its `fieldset` around every button.
- After a save that ends with "Something went wrong. Try again.", the focus lies on the pressed button, never on the body of the page. Intake chose the button over the alert.
- Each refusal shows anew. A second failed press clears the alert before it sets it again.
- "Create a gathering from a project" gains a scenario for an awaited list that lacks the project of origin.
- Tests cover each decision. The three tests the issue names check the sent requests only once the form is enabled again, and the last of them also checks the title and the address.
- A limit for the wait and a fix in any other form are out of scope.

Not architecturally significant, because each concerns the behaviour of one form, which neither an operator nor a running instance notices.

### Guard by the path of the form

The form keeps its path in a ref, set by its effect and cleared by its cleanup, as `ResponseForm.tsx` clears its ref `mounted`. The form counts as left when `router.latestLocation` names another path. The router sets that location as soon as a navigation starts, because the routes `/gatherings` and `/projects/$projectId` have loaders and the router keeps the form mounted while the loader of the next page runs. A list that arrives in that window would otherwise still send the save. A navigation that goes back to the form before the next page opened sets the location back, so the form is no longer left and a later save shows its result. A flag that only a navigation sets would stay set in that case and swallow every later save. The navigations of the form itself come after its last await, so they never meet the guard.

The guard sits right before each request and each navigation, never in front of a change of the form's own state. A left form therefore sends no save and no check of the join and opens no page, but an answer that arrives while it is left still shows in the form. An organizer who comes back before the next page opened then finds the form as the answer left it. Guarding the state as well would leave a stored gathering unnamed and a step pending for good, and a second press would store the gathering twice.

- `submit` and `saveFromStep` return at once for a press while the next page loads. `submit` does so before it clears the alert or commits typed place text, so the press changes nothing.
- `ticksToSend` sends no save after the refetch of the list.
- `openStep` and `checkAgain` show the answered check in the step, but `openStep` sends no PUT for a check that changes nobody. A refusal with `changed` that arrives while the form is left sends no new check and closes the step, so the form is usable again.
- `settle` runs its invalidations for a save the server took, so the lists of gatherings and projects are not stale. For a left form it then closes the step and names the stored gathering instead of opening a page. A new gathering also clears its days as after "Save & add another", so a press on return never stores it again. A changed gathering shows the values the server stored, as "Form while it saves" of `user-interface` asks after a save that keeps the form open.
- A 401 opens the sign-in page only while the form is not left, and the step it answered becomes usable again. A refusal or a failure shows as usual, also in the open step.
- An answer that stores nothing ends silently for a left form: a check that changes nobody, a 401, a refusal with `changed` and a list of projects that arrives late. The form is usable again without an alert or a saved line, as before the press. Nothing was stored, so a press on return saves once, and a 401 then opens the sign-in page.
- A left form that is still mounted moves the focus and fills its alert region as it would on its page. The organizer left through the header, so the focus is no longer on a button of the form, and the next page replaces the form once its loader answers. Skipping the focus for a left form would leave an organizer who comes back with the focus on the body. The focus stays on the body only after a 401, because no error is shown then.

An `AbortController` was the other candidate. It would also abort a request already sent, but a save the server took should still refresh the caches, and aborting a write leaves its outcome unknown. The ref follows the precedent in two components and needs no plumbing into the generated client.

Not architecturally significant, because neither an operator nor a running instance notices how a component guards its own continuations.

### Focus on the pressed button

The focus goes to the pressed button, as intake settled. `submit(addAnother)` records which button was pressed. "Save & add another" gets the id `${id}-save-next`. Wherever the form sets "Something went wrong. Try again." after a press, it also sets `focusAfterSave` to the id of the pressed button, so the existing effect focuses it once `isSubmitting` ends. A single local function that sets the text and the focus target replaces the bare `setRefusal(translate('error-unexpected'))` calls of the save path. A refusal with 422 keeps setting `focusAfterSave` to the first refused field, and a field wins over the button when both are set.

After the failure that closes the step the pressed button is gone, so the focus goes to "Save", as after "Back to the form".

Not architecturally significant, because the focus inside one form is no concern of an operator or an instance.

### Each press clears the alert

`submit` calls `setRefusal('')` before `form.handleSubmit`, synchronously in the event. React commits that render with the disabled form before any awaited result sets the text again, so the alert region empties and a new `Alert` element appears. The clear in `save` becomes redundant and goes. A test checks that the `Alert` element after the second failure is not the element of the first, which holds only when the region emptied in between.

A changing `key` on the `Alert` was considered. It would replace the node without the empty state the issue asks for, so the plain clear wins.

Not architecturally significant, for the same reason as the focus.

### Failure after a 200 from the step

`saveFromStep` wraps its call of `settle` after a 200 in `finished`. When it reports a failure, the step closes, the alert shows "Something went wrong. Try again." and `focusAfterSave` points at "Save". The step is never shown again for this save, so the form sends one PUT.

The issue names a failed invalidation as the example. `invalidateQueries` does not reject by default when a refetch fails, so the test makes a step after the 200 throw on purpose, for example with `vi.spyOn(queryClient, 'invalidateQueries').mockRejectedValueOnce(new Error())` set right before the press.

Not architecturally significant, because it is error handling inside one component.

### Header link "Gatherings" in the tests of a left form

The issue leaves the form through "Projects" in the header. The header holds "Gatherings" and "Members", so the tests leave through "Gatherings". No page outside the forms observes the list of projects, and the query function passes its abort signal on. Without an observer, TanStack Query aborts the fetch once the form unmounts, and the unguarded code would never send the POST. The tests that leave during the wait for the list therefore keep a `QueryObserver` on `getListProjectsQueryOptions()` subscribed, as another page that observes the same query would.

Not architecturally significant, because tests are no architecture.

### Focus in the step after a failed save

The decision about the focus names every save that ends with "Something went wrong. Try again.", and the step loses the focus the same way when both of its buttons were disabled. `JoinCheckStep.tsx` moves the focus to "Save and add to the project" when a save ends with an error and the step stays open. This covers a 500, a save that reached no server and a refusal with `changed`.

Not architecturally significant, for the same reason as the focus in the form.

### Other forms

`MemberForm.tsx`, `ProjectForm.tsx` and `SectionForm.tsx` disable their submit button through their `fieldset` while they save, set "Something went wrong. Try again." after an unexpected failure and set `focusAfterSave` only for a refused field. They lose the focus in the same way. They stay unchanged here, and the builder files a new issue that names them.

Not architecturally significant, because the scope of a change in other forms is no concern of an operator or an instance.

## Risks / Trade-offs

- A guard that misses one continuation still saves for a left form. Mitigation: the tests release the held answer after the organizer left and assert no save, one per wait.
- A test that asserts no request can pass without the guard when it asserts before the unguarded continuation would have sent. Mitigation: each test records requests when `fetch` is called, waits past the point where the released answer has settled, and is first run against the code without the guard, where it must fail.
- jsdom may keep `document.activeElement` on a button that became disabled, where a browser moves the focus to the body. A focus test could then pass without the fix. Mitigation: the same red first rule. jsdom keeps the focus there, so each focus test presses the button with the focus on the body, where a browser leaves it once the button is disabled. Some failures come without any wait, so there is no held answer during which a test could move the focus.
- The guard compares `router.latestLocation.pathname` with the path the form stored, so a navigation that keeps the pathname, such as a change of the search only, never counts as leaving. No organizer page leaves the form that way.

## arc42

No section of `docs/arc42/` changes. The change concerns the behaviour of one form, and no concept, building block or runtime scenario there describes it.
