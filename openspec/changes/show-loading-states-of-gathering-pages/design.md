# Design

## Context

See proposal.md for the reason. The parts that a loading page needs exist: `loadPage` in `client/src/lib/loadPage.ts`, `Area`, `PageSkeleton`, `SkeletonFrame`, `SkeletonLine` and `SkeletonWords` in `client/src/components/`, the announcement in `client/src/hooks/loadingAnnouncement.ts` and the record `client/src/hooks/skeletonShape.ts`. The page of one gathering uses all of them and shows how a loader names critical and secondary requests.

Two constraints shape the work.

- `PageSkeleton` hides its content from assistive technology and sets a browser tab without a title. A real title cannot stand in it.
- The loader of a page ends at the clock of 1 second once its critical data are there, also after a slow check of the session. A page without critical data therefore always reaches its component in time.

The issue names the requirements "Projects that fail to load in the form of a gathering" and "Save while the list of projects loads". The specs no longer hold them. "Data of the form of a gathering" stands in their place and makes the list of projects critical, so this change modifies that one and removes nothing.

## Goals / Non-Goals

**Goals:**

- The three pages use the existing parts, and the rules in `user-interface` are general enough for the other pages that still need a skeleton.

**Non-Goals:**

- The pages to invite and to set a line-up, and the page of one gathering.
- New visible texts. Every text exists in the catalogs.

## Decisions

**The list and the new form render their title in the page component and not in a `pendingComponent`.** They have no critical data, so the loader passes only secondary requests to `loadPage`. The component shows `PageTitle` and below it an `Area` that holds the skeleton. The heading is then one element from the start, keeps the focus and names the tab. Teaching `PageSkeleton` a real title was rejected, because the heading would be replaced when the data arrive and lose the focus.

**The list of gatherings is an `Area` named after the page.** Its name is `gatherings-title` and its heading is the main heading, which gives the text for the screen reader and the focus after the retry. A list that is out of date has no visible heading of its own, so its warning stays above the page in `LastState`.

**The bars for "Order" are bars and no control.** A skeleton is hidden from assistive technology, so nothing in it may take the focus.

**The form waits in an `Area` that knows only loading and loaded.** A failed list of projects counts as loaded for this area, because the notice belongs to the field. The form counts as ready once no request that it waits for is running any more, and this state then stays, so a later reload never brings the skeleton back. Waiting for the answer and not taking an older list follows the issue, which lets the form appear once every part has answered or failed. It also fits the rule that a form opens with the values that the press loaded. The page to edit has a `pendingComponent` with `PageSkeleton` for the time without the gathering or its counts. Both use the same skeleton of the form, and the area follows the skeleton of the page without a second shortest time.

**The loader of the form also requests the list of gatherings but never waits for it.** The list only feeds the suggestions. The page to edit requests the settings at once and waits for them only when the gathering has times, as the page of one gathering does. The form of a new gathering has no times and keeps loading the settings once a time is entered.

**The notice at the field is `FieldFailed`**, as for the preselection on the page to invite. It stands in the group of the projects, and its focus after a retry is the `legend` of `ProjectsField`. The failed state must last while the retry runs, which `useFailedToLoad` provides.

**The project of origin counts as existing until a list has answered since the form opened.** `GatheringForm` takes its ticks and its origin from the first list today, which would drop the project when that list is missing. It now starts a new gathering with the project from the address and drops it only when an answered list lacks it. An older list that fails to load again shows with the usual warning. When it lacks the project of origin, the tick stays without a checkbox until a list answers. Keeping the error page for that case was rejected, because the issue wants the form to stay usable. Showing the notice at the field as well was rejected, because one failed request would then lead to two messages.

**A refused project without a known name uses the existing text `error-project-gone`.** The names of the projects of a stored gathering come from the gathering itself. Without this case the message would hold an empty name.

**Only the gathering list records that no project exists.** It always tells, and it is the usual way to the form. A wrong guess moves the fields of the form once, which the issue accepts.

**The page of one invitation requests the line-up always and waits for it only for an open gathering in a project.** The address does not tell whether a project exists, and waiting for the gathering first is the delay that the issue names. The loader also waits for the settings within the second, so that the line of the last change does not appear later on a fast page. They still fail without a message. The skeleton reads the gathering list only from the cache and sends no request for it.

**Affected sections of arc42.** Section 8, "Cross-cutting concepts", in the part about the data of a page: the definition of critical data gets the exception for a list whose title needs no data, and secondary data can belong to a field of a form, whose failure stands at that field. It also says that a form appears in one piece. No other section changes, because no building block, runtime scenario or term is new.

**No record in `docs/decisions/`.** The decisions about critical data and forms have their home in section 8 and change no existing record. The others are details of the client that need neither.

## Risks / Trade-offs

- [The device guesses wrong whether projects exist, or only past projects exist, which the field leaves out] → On a narrow page every field moves once. The next visit to the gathering list corrects a wrong record.
- [A tick without a checkbox when an older list lacks the project of origin] → The warning above the page offers "Try again", and the gathering lands in the project from which the organizer came.
- [The form waits for the projects also in an instance without any] → It waits for the answer only, and a failure lets it appear at once.
- [Existing tests expect the error page for a failed list of projects] → They change with the requirement and keep the case of the counts.
