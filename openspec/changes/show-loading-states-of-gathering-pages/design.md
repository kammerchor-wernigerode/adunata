# Design

## Context

See proposal.md for the reason. The parts that a loading page needs exist: `loadPage` in `client/src/lib/loadPage.ts`, `Area`, `PageSkeleton`, `SkeletonFrame`, `SkeletonLine` and `SkeletonWords` in `client/src/components/`, the announcement in `client/src/hooks/loadingAnnouncement.ts` and the record `client/src/hooks/skeletonShape.ts`. The page of one gathering uses all of them and shows how a loader names critical and secondary requests.

Two constraints shape the work.

- `PageSkeleton` hides its content from assistive technology and sets a browser tab without a title. A real title cannot stand in it.
- The loader of a page ends at the clock of 1 second once its critical data are there, also after a slow check of the session. A page without critical data therefore always reaches its component in time.

The issue asks for a notice at the field "Projects" when the list of projects fails. It names the requirements "Projects that fail to load in the form of a gathering" and "Save while the list of projects loads", which the specs no longer hold. "Data of the form of a gathering" stands in their place and makes the list of projects critical on purpose, because a save without the list could drop the project from which the form was opened. This change follows that requirement and not the issue.

## Goals / Non-Goals

**Goals:**

- The three pages use the existing parts, and the rules in `user-interface` are general enough for the other pages that still need a skeleton.

**Non-Goals:**

- The pages to invite and to set a line-up, and the page of one gathering.
- New visible texts. Every text exists in the catalogs.

## Decisions

**The list and the new form render their title in the page component and not in a `pendingComponent`.** The list has no critical data, so its loader passes only secondary requests to `loadPage`. The loader of the new form waits for the list of projects until the clock ends. The component shows `PageTitle` and below it an `Area` that holds the skeleton. The heading is then one element from the start, keeps the focus and names the tab. Teaching `PageSkeleton` a real title was rejected, because the heading would be replaced when the data arrive and lose the focus.

**The list of gatherings is an `Area` named after the page.** Its name is `gatherings-title` and its heading is the main heading, which gives the text for the screen reader and the focus after the retry. A list that is out of date has no visible heading of its own, so its warning stays above the page in `LastState`.

**The older list takes the change before the list opens.** The page no longer waits for a new answer beyond 1 second, so a list from before a save or a deletion would contradict the notice above it. The client therefore drops a deleted project from the list it holds and puts a saved gathering into its row, as it already drops a deleted gathering. A project of the saved gathering that the held list lacks joins it, because the order by project would otherwise show the gathering nowhere. The projects that the gathering joined or left get their days and their place among the current and past projects from the gatherings in the list, as after the deletion of a gathering. A new gathering arrives with the new answer, because its row needs counts that the client does not have. When the first request of the list still runs during a save, its answer may be older than the save, so the client changes that answer before it loads the list again. Cancelling the request was rejected, because a page that the organizer already opens may wait for it. The order of the rows follows with the new answer. Showing the skeleton instead was rejected, because it would hide every row that did not change.

**The bars for "Order" are bars and no control.** A skeleton is hidden from assistive technology, so nothing in it may take the focus.

**The form waits in an `Area` that knows only loading and loaded.** The form counts as ready once no request that it waits for is running any more, and this state then stays, so a later reload never brings the skeleton back. Waiting for the answer and not taking an older list follows the issue, and it fits the rule that a form opens with the values that the press loaded. The page to edit has a `pendingComponent` with `PageSkeleton` for the time without the gathering, its counts or the list of projects. Only the time zone of a gathering with times can still be missing after that. Both use the same skeleton of the form, and the area follows the skeleton of the page without a second shortest time.

**A failed list of projects leads to the error page on both pages.** Within the first second the loader fails, as on every page with critical data. After that the page of a new gathering already shows its title and its skeleton, so its component throws the error and the error page of the route takes over. An answer with status 404 counts as a failure too, because the client hands it to the page as an answer. The address does not change, so the error page itself moves the focus to its heading when it replaces a heading that had the focus. "Try again" there loads the list and opens the page again. Once the form has appeared, a failed reload only shows the warning about the last state, so no input is lost.

**The loader of the form also requests the list of gatherings but never waits for it.** The list only feeds the suggestions. The page to edit requests the settings at once and waits for them only when the gathering has times, as the page of one gathering does. The form of a new gathering has no times and keeps loading the settings once a time is entered.

**The skeleton of the form takes the gathering once it is there.** It then adds the choice of another time zone, the strip of the days and the sentence below the deadline, shows the group of the projects for a gathering in a project also when the device knows of none, and leaves the group out for a cancelled gathering in no project. The number of projects, a description of more than two lines, more than one place and the fields of other time zones stay an estimate and may move the fields below them.

**Only the gathering list records that no project exists.** It always tells, and it is the usual way to the form. A wrong guess moves the fields of the form once, which the issue accepts.

**The page of one invitation requests the line-up always and waits for it only for an open gathering in a project.** The address does not tell whether a project exists, and waiting for the gathering first is the delay that the issue names. The loader also waits for the settings within the second, so that the line of the last change does not appear later on a fast page. They still fail without a message. The skeleton reads the gathering list only from the cache and sends no request for it.

**Affected sections of arc42.** Section 8, "Cross-cutting concepts", in the part about the data of a page: the definition of critical data gets the exception for a list whose title needs no data, and secondary data can belong to a field of a form, whose failure stands at that field. It names the time zone in the form of a gathering as the exception. It also says that a form appears in one piece and when its data are critical. No other section changes, because no building block, runtime scenario or term is new.

**No record in `docs/decisions/`.** The decisions about critical data and forms have their home in section 8 and change no existing record. The others are details of the client that need neither.

## Risks / Trade-offs

- [The device guesses wrong whether projects exist, or only past projects exist, which the field leaves out] → On a narrow page every field moves once. The next visit to the gathering list corrects a wrong record.
- [A failed list of projects takes away the form, although every other field could be filled in] → The error page offers "Try again", and no gathering is saved without the project from which the form was opened.
- [The form waits for the projects also in an instance without any] → It waits for the answer only, and the skeleton shows after 1 second.
