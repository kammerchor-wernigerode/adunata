## Context

See proposal.md for the motivation. `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx` gets the project of origin as the prop `project` from the address `/gatherings/new?project=<id>`. It reads the list of projects with `useListProjects`. `settledOrigin` stays undefined until the first usable list arrives, then holds the project of origin when that list holds it and `undefined` when not. A `useLayoutEffect` ticks the project of origin once it settles, so a list that arrives late already ticks it. Before that moment `projectIds` is empty, and after a failed load it stays empty. `save` opens the page of `returnTo` whenever it is set, and `returnTo` falls back to `project` while no list has settled. So a save before the list or after a failed load stores the gathering in no project and still opens the page of the project. "Cancel" uses the same `returnTo` and already opens `/gatherings` after `refuseProjects` dropped a deleted project of origin. `client/src/lib/dataOf.ts` gives `failedToLoad` for a failed query, and `client/src/lib/expiredSession.ts` sends the organizer to the sign-in page when a query answers 401.

The requirement "Create a gathering from a project" of `projects` stands last in the unarchived change `add-project-line-up`, and "Field of the projects" of `gatherings` stands last in the unarchived change `extend-project-line-up`. This change modifies both texts, so it is archived after those two changes.

## Goals / Non-Goals

**Goals:**
- No request of a new gathering opened from a project silently leaves out the project of origin.
- The page of the project with its notice opens only for a gathering that lies in that project.

**Non-Goals:**
- The field "Projects" of a gathering with invited members, which #217 changes.
- A new catalog text, a change of the server or of the API.
- A change of the three flows that may still store outside the project: the second save after a refusal with `deleted`, a first list that does not hold the project of origin and a tick the organizer removed.

## Decisions

### Decisions the issue settled
The change keeps the decisions of the issue as they are. A gathering opened from the page of a project is saved into that project or not at all. While the list of projects loads, "Save" waits for it. When the load failed, the form says so with the error region it has and saves nothing. The page of the project opens after "Save" only when the saved gathering lies in that project. "Cancel" opens the page of the project the form was opened from, and the list of gatherings when that project was deleted, and the requirement names both cases. Tests cover a save before the list has loaded, a save after a failed load and "Cancel" after the project was deleted, and the test "names the project it was opened from when a later list no longer holds it" waits for the render. None of them is architecturally significant, because each changes the behaviour of one form in the browser and no operator or running instance notices it.

### Decisions intake settled
"Save & add another" waits and refuses exactly as "Save" does. The failure stands in the alert region below the buttons, the one `refusal` fills, with a text from the catalog. The target after "Save" is judged by the `projectIds` of the gathering in the answer of the server. "Cancel" keeps opening the page of the project while the list loads and after a failed load. A tick the organizer removed on purpose stays possible, so "into that project or not at all" guards against silent loss and not against a choice. None of them is architecturally significant, for the reason above.

### Wait for the list inside the submit
When the form creates a gathering, has a `project` and `settledOrigin` is still undefined, the submit handler awaits the list of projects before it calls `save`, for example with `queryClient.fetchQuery` or `projectsQuery.refetch()` on the key of `getListProjectsQueryKey()`. It then judges the answer. A list that holds the project of origin adds it to the `projectIds` it sends, because the handler holds the values from before the list arrived and the layout effect ticks the field only on the next render. A list without the project of origin settles the origin as dropped and the form saves as today. An end of the wait without a usable list leads to the next decision. A 401 sends nothing, because `expiredSession` already sends the organizer to the sign-in page. While the handler waits, `isSubmitting` holds, so the `fieldset` stays disabled and a second press cannot send a second request. Alternative: disable "Save" while the list loads. Rejected, because the issue asks that "Save" waits, and a disabled button gives no reason. Not architecturally significant, because it changes only the order of requests in one form.

### No usable list reuses `error-unexpected` and loads again
When no usable list came, "Save" and "Save & add another" set `refusal` to `translate('error-unexpected')`, "Something went wrong. Try again.", send no request and trigger a new fetch of the list. The text already serves this form for an unexpected answer, and the new fetch makes "Try again" true. Once the list arrives, the existing effect ticks the project of origin, as the test "ticks the project it was opened from once a list answered with an error status loads again" shows, and the next "Save" stores the gathering in the project. The form counts every end of the wait without a usable list as the failure: a failed answer, a load paused offline and a cancelled request. Only a 401, which the form detects with `statusOf`, sends nothing without the alert, as the previous decision says. Alternative: a new text such as "The projects could not be loaded." Rejected, because intake asks for an existing text where one fits, and a new key needs both catalogs. Alternative: `error-page-text`. Rejected, because it speaks of the page and stands in the error notice of a route. Not architecturally significant, because it is one text of one form.

### Return to the project only for a stored gathering in it
`save` opens `/projects/$projectId` only when `returnTo` is set and `result.data.projectIds` holds it, otherwise `/gatherings/$gatheringId`. The rule keys on `returnTo`, the settled origin, and not on the project of the address. A first list without the project of origin therefore never leads back to it, even when a later list holds it and the organizer ticks it, as the test "treats a project missing from the first list as unknown when a later list holds it" expects today. Alternative: compare with the ticks the form sent. Rejected, because the answer of the server is what the page of the project will show. Not architecturally significant, because it changes one navigation of the client.

### "Cancel" keeps its code
"Cancel" keeps its handler, which already opens the page of `returnTo` or `/gatherings`. The change adds its two cases to the requirement and a test for "Cancel" after a refusal with `deleted`. A first list without the project of origin counts as deleted, as the code treats it today. Not architecturally significant, because nothing an operator sees changes.

### Wait for the render in the existing test
The test "names the project it was opened from when a later list no longer holds it" waits, after it invalidates the list, until the form shows the new list, for example with `waitFor` on the checkbox Passion or on the absence of a checkbox of the later list, before it types and saves. The builder picks the first visible effect of the new list in `ProjectsField.tsx` that the test can observe. Not architecturally significant, because tests are not architecture.

### Architecture documentation
No section of `docs/arc42/` changes. The building block view and the cross-cutting concepts name no single form, and the handling of a failed query already follows the concept there. No decision record is drafted, because no decision of this change is architecturally significant.

## Risks / Trade-offs

- [A list that never answers keeps the form disabled] → The query of the list ends with an answer or an error like every query of the client. Every end without a usable list leads to the alert, also a query paused offline or a cancelled request, and only a 401 sends nothing without it, because the organizer moves to the sign-in page. While the form waits, the `fieldset` disables "Cancel" too, as it does during every save today. The wait lasts as long as the request in flight, including the retries of the query. A request that pauses offline during the wait keeps the form disabled until the network returns, as a save does that waits for the network.
- [The `projectIds` sent after the wait and the ticks shown could differ for a moment] → The handler adds only the project of origin, which the layout effect ticks on the next render, so both agree once the form renders again.
