# Design

## Context

- The shared query function in `client/src/api/checkedAnswer.ts` rejects every status except 200, 401 and 404. A failed reload therefore leaves the last data in the cache. `sourceOf` in `client/src/lib/source.ts` already reports them as `loaded` with `outOfDate`, but nothing shows that.
- `useFailedToLoad` counts a query with data and a failed reload as failed. Every list that uses it swaps its content for `LoadFailed`.
- `loadGathering`, `loadProject` and four routes redirect on a missing record. Several components return `<Navigate>` when a reload finds the record gone. Both line-up pages, the form of a project, `RemoveFromLineUp` and `CancelGathering` navigate away after a write that answers 404.
- `RouteError` gets every error of a route, whether a request failed or the code threw. It already loads the data first and renders the route after that through `loadBehindNotice`, so its retry needs no change.
- `Area` holds the region with `role="alert"`, the name for a screen reader and `LoadFailed`. The sections of the page of a project and the parts of the settings page use `LoadFailed` without it.
- The router renders a missing record in the place of the route that the thrown `notFound` names, when that names one. Without a name it looks upward for a route with a component of its own and ends at the root, which would mount the frame anew.

## Goals / Non-Goals

**Goals:**

- One place per error class that every page uses, so a new page gets the behavior without a rule of its own.
- Less code in the form of a gathering, because it no longer handles a missing list.

**Non-Goals:**

- Skeletons and areas for further pages. A list that never loaded keeps its alert below the heading.
- An expired session, the texts per reason, client checks of a form, a time limit for requests, a state without a network and reports of faults to the server.

## Decisions

### Settled by the issue

The error classes, all texts in both languages, the sentences and links per record, the place of the warning, the rules for the focus, the button of each error page and the list of failures without a message are those of the issue. It also asks for the shadcn components `alert` and `button`, which exist.

### One table of missing records

`client/src/app/` gets a table that maps each kind of record to its sentence, its link text and its target. `NotFound` takes an entry of it and otherwise shows what it shows today for an unknown address. The same table gives the link after a text about status 404, so page and alert cannot differ. The link to the members carries `memberListSearch()`, so the list keeps its chips.

Import levels decide the exact folder. The alert needs the table too, so it lies on a level that `components` and the pages may both import.

Loaders throw the `notFound` of the router with the id of their own route, so the frame around the page stays the same element. `NotFound` then uses the surrounding frame as `RouteError` does and reports itself to the frame through `ReportedFailure`, which gives the breadcrumbs of a page that does not load. A component that finds the record gone after a reload renders the same component directly. Throwing to the root, as the prototype does, was rejected, because it mounts the frame anew.

### Link for every record in the table

The issue names the links for a gathering, a project and a member. A section, an invitation and a member of a project get theirs from the same table. One rule is easier to keep than a list of exceptions, and the form of a section would otherwise be a dead end. The exceptions are moving a section in its list, the public pages, which have no list to go to, and a link to the page that is already open. The last one concerns the question before a mail from a row of the overview, whose link "To the gathering" would lead to the overview itself.

One component shows a `Message` with its link and replaces `translate(failure.id, failure.args)` in every alert of a form, a page and a dialog. `SectionRow` keeps the plain text, and `RecordLink` renders nothing when its target is the open page.

### Which record is gone

A status 404 for an invitation or for a member of a project does not say whether the gathering or the project above it still exists. The page asks the server for the record above before it names one, because the cache can hold that record for 10 seconds after its deletion. After an action the page reads it outside the cache, so the page and its text stay. When that read fails, the text names the record of the action.

### Text after a mail from a row of the overview

The issue drops the link there because the list loads again. The question before the mail stands outside of the row, so it stays open with the text while the row goes with that load. A text above the list was rejected, because the question already names the reason. Leaving the overview as it is was rejected, because the row would keep offering an action that cannot work.

The changes `give-line-up-actions-one-label`, `keep-names-out-of-german-prepositions` and `ask-before-sending-mail` must be archived before this one, because this change builds on requirements that they rename or change.

### Pages with input keep the last record

A hook in `client/src/hooks/` or `client/src/lib/` keeps the last data with status 200 of a query and says whether the record is gone. The forms, both line-up pages, both choices of members to invite and the page of one invitation use it. The form of a member and of a section find their record in a list, so they keep the last entry in the same way. That replaces the state `asked`, which holds the member or the section today only while the question to delete is open. After an own deletion the page must not say that the record is gone, so it stops saying so once the deletion was confirmed.

A choice of members that has never shown holds no input either, so it gives way to the page for a missing record too. The page of a gathering, of a project and of a member in a project hold no input and give way to the page for a missing record.

When a save has already named the reason in its alert, the page does not repeat it above.

### Cached record after status 404

Every place that learns of status 404 for the record of its page marks the cached queries of that record as stale without loading them. These are the save, the dialogs about the mail and about new links, the check of the join and a reload. The loader behind "Cancel" then asks the server and finds the record missing. The page for a missing record marks the queries too, so a page that finds its record missing before its content showed needs no code of its own. Removing the queries was rejected, because the open form still reads them.

### Which data count as out of date

A page collects its queries that decide about the warning, which are its critical data and the data of its areas. Not counted are the session, the legal links, the name of the ensemble, the preview below "Projects" and settings that only give the time zone. Data that several parts of a page share, such as the members in the form of a section, belong to no area and count for the page.

|Out of date|Warning|
|-|-|
|One area with a heading|Below that heading|
|Two or more areas|Above the page|
|Critical data, or data without an area|Above the page|
|An area that shows no heading, such as responses without an invitation or an empty "Asked"|Above the page|

`Area` gets the state out of date and hands its content the warning, because some headings, such as the one of the summary, stand inside the content. The page tells its areas when it shows the warning itself. `LoadFailed` gets the second kind with its text and the look of a warning. It keeps `useRetry`, so the rules for the focus hold without new code.

`useFailedToLoad` counts a query only as failed while it holds no data with status 200. The lists then keep their content. `failedToLoad` in `source.ts` keeps its meaning, because the retry and the preload use it to tell whether a load worked.

Two pages do not start from old data. The form of a table of the settings copies its values once when it opens, so old values would stay in the fields after a retry. The page for the invitations to a project leads away when no gathering takes responses, and an old list cannot decide that. Both show `LoadFailed` until the load works. A form that is already open keeps its input and shows the warning.

The list of invitations to a gathering answers a missing gathering with status 200 and an empty list. The page for its invitations therefore asks for the gathering first in "Try again", both in the alert and in the warning about the last state, and takes a new list of invitations only once the gathering has answered. When the gathering fails to load again, the page keeps the list it holds. It takes a first list even then, because without one it could not show the choice.

The place of the warning does not change while its retry runs. `LastState` tells the page when a retry starts and ends, and `queriesAbovePage` keeps the warning above the page in between, also when only one area is still out of date.

### Announcement beside the button

The region with `role="alert"` holds only the text. `FieldFailed` puts the button with its `role="status"` inside the region today, so it changes in the same way as `Area`. The three sections of the page of a project and the two parts of the settings page use `Area` with an empty skeleton. That gives them the region and the name.

### Response after a save

`reloadAfterSave` writes the saved response over older data with `setQueryData`, which clears the error of the failed reload. The warning would then be missing although the rest of the page is old. It therefore writes the data into the state of the query and keeps the error. A resend, a cancellation and new invitations change the cached rows in the same way through `changeCached`.

### Both public pages

The page behind a link to a project shows the warning above its first section instead of an error inside it. Its open cards repeat the text below "Save response", as the response page does. Both use `ResponseForm`, and a card is as far from the top as the form of the response page.

### Critical data of the form of a gathering

The loaders ask for the projects and, for a stored gathering, for the counts with `query` in place of `prefetchQuery`, so a failure rejects and the error page shows before anyone has typed. The form then always starts with both. The state for an origin that is still open, the notice in `ProjectsField`, the wait of a save for the list and the refusal of a save without counts go. A save uses the counts that the form holds. If they are too old, the server refuses the join as `changed` and the step "Check the change" opens, as it does today. The wait for the time zone of the instance stays.

Keeping the notice in the field was rejected, because the issue counts this failure as one of the page, and two ways for one list are what this change removes.

### Failed request or fault

A class of its own marks an error of a request. The shared query function throws it for an unexpected status, for a request without an answer and for an answer that it cannot read. `source.ts` throws it too. `RouteError` shows its texts of today for that class and the page about a fault for every other error. Looking for the error among the failed queries was rejected, because a query replaces its error with each new attempt.

A script of a page that does not load counts as a fault. The browser keeps a failed import, so only loading the document again helps, which is what "Reload page" does.

### Texts of the chosen language

`LocalizationProvider` keeps the last catalog that loaded. When the chosen one fails, it sets the choice back and reports the failure, and it stores a choice on the device only once its texts are there. `CatalogUnavailable` shows only while no catalog has ever loaded. A new choice of a language that failed has to ask again, although the query holds an error. The three further attempts of the request stay, so the text appears after them.

In the account menu the choice closes the menu. The text therefore stands above the button of the menu, where a failed sign-out stands already.

### Documentation

|Section of arc42|Change|
|-|-|
|[5, white box client](../../../../docs/arc42/05-building-block-view.md#white-box-client)|`app` also holds the page for a missing record and the page about a fault in the client.|
|[8, state of a source of data](../../../../docs/arc42/08-cross-cutting-concepts.md#state-of-a-source-of-data)|Data that are out of date show a warning. A missing record is told apart from a failure. A table names the error classes with what a load and a write do, and why a failed request and a fault differ.|
|[8, user interface](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface)|The rule about the page for an unknown address also covers a missing record, whose loader decides.|

No decision needs a record. Section 8 of arc42 holds the subject of each, and none changes an existing record.

## Risks / Trade-offs

- [The change reaches most pages] → The behavior sits in few shared parts, and the tasks move one error class at a time, so the checks pass after each group.
- [An organizer ticks a deleted project again while the list of projects is out of date] → The server refuses it again with the same text. The warning says that the list is old.
- [A save uses counts that are out of date] → The server checks the join under its locks and refuses an outcome that changed.
- [A member who opened a form keeps typing although the record is gone] → The text above the form says so, and nothing that was typed is lost.
- [Pages outside of areas show the warning above the title, far from a long list] → The list stays usable, and #710 gives further pages their areas.
