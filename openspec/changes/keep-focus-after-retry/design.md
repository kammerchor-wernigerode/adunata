# Design

## Context

`LoadFailed` in `client/src/components/LoadFailed.tsx` takes the optional property `focusAfterwards`, the id of an element. After a successful retry it focuses that element when the focus is on its own button or on the body. It does so as soon as the promise of the retry resolves.

TanStack Query tells its observers about a result in a later task than the one that resolves the promise of `refetch`. So `LoadFailed` looks for the heading before React has rendered the result. That works for a heading that stands before, during and after the load, as on the settings pages. It fails for `ProjectAsked`, for three reasons:

- The failed section and the loaded section are different elements with the same id `asked-heading`. The focus would go to the old one, which then leaves the page.
- After a request without any answer the query holds no data. A retry sets it back to pending, and the section renders nothing until the result is there.
- Without an asked member the section renders nothing at all after the load.

## Goals / Non-Goals

**Goals:**

- One mechanism in `LoadFailed` for every place, without focus code in a caller.
- A caller cannot leave out the heading.

**Non-Goals:**

- The page "The page is not loading right now", in German "Die Seite lädt gerade nicht", of `RouteError` keeps its behavior. That includes the focus on "Try again" of a part that fails while the rest of the page loads.
- `useFocusAfterSave` keeps its behavior, and so does `useSubmission` for every control other than "Try again".
- No layout, text or style changes.

## Decisions

### The property `focusAfterwards` is required

Its type becomes `string` instead of an optional one. `pnpm run build` runs `tsc`, so a use without it fails the build and with it CI. A lint rule or a script would be one more thing to maintain for the same result. A default of the main heading was the alternative, but then a part with its own heading could leave it out unnoticed.

No record, because section 8 of the architecture documentation holds the accessibility rules.

### `LoadFailed` moves the focus after the result has rendered

After a successful retry `LoadFailed` waits for `notifyManager.schedule` of `@tanstack/react-query` and only then looks for the heading and the focus. The query library runs the callback after the notifications it has queued before, so React has rendered the result by then. This adds no delay of a chosen length. The wait belongs only to the successful case.

Making the heading of `ProjectAsked` one stable element was the alternative. It does not help while the section renders nothing. An effect in `ProjectAsked` would repeat the mechanism in a caller.

No record, for the same reason as above.

### The focus waits for the part retried last

A pressed "Try again" is disabled while it loads, so the focus rests on the body. When someone retries two parts of the page of a project and the first one loads, its heading would take the focus from there. The part retried last could then neither move the focus to its heading nor back to its "Try again". `useRetry` already remembers which "Try again" was pressed last and which ones still load. It hands `LoadFailed` a function that tells whether this retry may still move the focus, and `LoadFailed` leaves the focus alone while a later retry loads.

A failure of the earlier retry follows the same rule. It has two ways to take the focus. After an answer with an error status the alert stays, and `useSubmission` returns the focus to its button. `useRetry` therefore passes it the same function. After a request without any answer the alert leaves the page during the load and a new one appears. That one takes the focus only when no retry pressed last still loads.

The new alert of a part has the same id for its button as the one before, derived from `focusAfterwards`. So `useRetry` recognizes the "Try again" pressed last after its alert has appeared anew. Once a retry is over and the result has rendered, `useRetry` checks the focus again, because an alert can appear before the retry is over. The check also follows a successful retry, because a retry of `RouteError` succeeds when the page loads while one of its parts fails. A run whose "Try again" is gone after this check is forgotten, so an alert that appears later has nothing to do with it.

Each press is a run of its own, which remembers four things. They keep the focus from a "Try again" that has nothing to do with the retry.

- Its identity. An alert that appears anew has an enabled button, so the same part can have two runs at once. The end of the first one leaves the second one running.
- The alerts that stood on the page or still loaded at the press. When the pressed button is gone, only an alert that is not among them takes the focus. That is the one in the section "Asked" after a retry of the line-up in which only the asked members failed, also when the gatherings fail again beside it.
- The alerts that this retry can make appear. A part that still loads for the first time can fail during the retry, and its alert is new too. `LoadFailed` therefore takes the optional property `alsoReloads`, the headings of other parts whose alerts can follow from its retry. The line-up names the asked members, and the alert for the whole page "Settings" names its two parts. Without the property no alert of another part takes the focus. `RouteError` loads the whole page, so it sets no limit.
- Whether its page was left. The run listens to the router until a navigation leads to another path. From then on it moves the focus neither to a heading nor to a "Try again". The ids of the line-up are the same for every project, so an id alone cannot tell two projects apart. A comparison of the paths at the end of the retry was the alternative, but it misses someone who left the page and came back. The key of the entry in the history misses it too, because the way back restores the key. While another page is opening, the router already reports its path although the old page still shows. So the page of a run is the one the router resolved last, and a run that starts while another path is opening counts as left from the start.

No record, for the same reason as above.

### The main heading is the fallback

When no element with the id exists after the render, `LoadFailed` focuses `main h1`, the selector that the invite page of a project uses already. Only the section "Asked" leaves the page this way today. The check that the focus rests on "Try again" or on the body applies to the fallback too.

No record, for the same reason as above.

### Heading of each place

|Place under `client/src/routes/_organizer/`|Heading|
|-|-|
|`settings/sections/index.tsx`|main heading|
|`settings/sections/-components/SectionForm.tsx`|main heading, whose id both pages pass as a required property|
|`settings/sections/-components/DeleteSection.tsx`|its `h2` "Delete section"|
|`projects/$projectId/invite/index.tsx`|main heading|
|`projects/-components/ProjectAsked.tsx`|its `h2` `asked-heading`, in both branches|
|`projects/-components/ProjectGatherings.tsx`|its `h2`, which gets an id|
|`projects/-components/ProjectLineUp.tsx`|its `h2` `line-up-heading`|
|`members/index.tsx`|main heading|
|`gatherings/index.tsx`|main heading|
|`gatherings/$gatheringId/invite/index.tsx`|main heading|

`PageTitle` takes an `id` and has `tabIndex={-1}` already. Each `h2` gets `tabIndex={-1}`, as on the page "Settings". New ids come from `useId`.

The list "Members" of the form of a section has a legend, but it is no heading and stands only once the list has loaded. So the form uses the main heading. In the loaded section "Asked" the `h2` takes the focus and not the trigger inside it, because every other place focuses a heading.

### Architecture documentation

Section 8, `docs/arc42/08-cross-cutting-concepts.md`, names the rule in its accessibility table only for the page "Settings" and the forms of a table of settings. It then describes the rule for every part of a page, with the main heading for a part without a heading or one that has left the page. No other section changes.

### Rule of the page "Settings"

The capability `instance-settings` has a focus rule of its own for the page "Settings" and the forms of a table. The general rule now has its home in `user-interface`. The requirement in `instance-settings` refers to it and keeps only which heading takes the focus on these pages. Their behavior does not change.

## Risks / Trade-offs

- [The wait relies on the order in which the query library runs its callbacks] → `notifyManager` is public API, and the tests of the section "Asked" fail on an assertion when the order changes.
- [An id that matches no element moves the focus to the main heading without an error] → The focus is never lost, and each place has a test for its heading.
- [The retry of the line-up also loads asked members that failed. When only they fail again, the line-up shows but the retry counts as failed] → The focus goes to the "Try again" that appears in the section "Asked", once the retry is over.
- [A retry pressed later that never gets an answer holds back the focus of an earlier one that has loaded] → Accepted. The focus belongs to the part the person asked for last, and a single retry without an answer waits in the same way. A time limit would move the focus at a moment nobody expects.
- [Two alerts with the same `focusAfterwards` on one page would share the id of their button] → Each alert names the heading of its own part, and no page shows two alerts for one heading.
