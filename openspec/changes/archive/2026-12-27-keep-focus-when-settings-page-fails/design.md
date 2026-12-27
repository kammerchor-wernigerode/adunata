# Design

## Context

`client/src/routes/_organizer/settings/index.tsx` renders one `LoadFailed` for the whole page when settings and sections both failed, and otherwise one below the heading of the failed part. Each has a button id derived from its `focusAfterwards`. So the alert for the whole page is a new button to `client/src/hooks/useRetry.ts`.

When the pressed button has left the page, `useRetry` focuses a new one only if the retry named it in `alsoReloads`. The alert for the whole page names both parts. The alert below "Details and rules" names nothing, so the focus stays on the body.

A temporary test reproduced the loss, with an answer of status 500 and with a request without an answer, and both when the sections failed during the retry and after it. With the property below, all of these cases passed.

`useListSections` loads again when the window gets the focus. `useSettings` turns that off for the settings.

## Goals / Non-Goals

**Goals:**

- The page uses the mechanism that `useRetry` and `LoadFailed` already offer.

**Non-Goals:**

- `useRetry`, `LoadFailed` and the name of `alsoReloads` stay as they are.
- The alert below "Lists of the ensemble", in German "Listen des Ensembles", has the same gap in the code. It stays, because nothing loads the settings again while the page is open.

## Decisions

### The alert below "Details and rules" names the alert for the whole page

It gets `alsoReloads={[titleId]}`. The alert for the whole page also stands for the settings, which this retry loaded, so it is a target that this retry may name. It stands for the sections too, which the retry did not load. `user-interface` keeps the focus from the alert of such a part, so its requirement names this page as an exception.

A special case in `useRetry` for alerts of a whole page was the alternative. It would change every page for a case that only this one has.

No record, because the accessibility rules in section 8 of the architecture documentation hold the subject.

### The focus also moves when the sections fail after the retry

After a failed retry the focus is on "Try again" below "Details and rules". `useRetry` remembers that retry as long as its button stands. When the sections fail later, the button leaves the page and the new alert takes the focus through the same property.

`user-interface` says that an alert that first appears after a retry is over takes no focus because of it. That rule keeps the focus from a part that has nothing to do with the retry. Here the new alert replaces the one with the focus, and the body would be the only other place. The exception for this page therefore covers this case too. It ends when the person leaves the page, because `useRetry` forgets the retry then. Suppressing it would need more code and bring back the loss.

No record, for the same reason as above.

### Architecture documentation

No section of `docs/arc42/` changes. The accessibility table in `docs/arc42/08-cross-cutting-concepts.md` already says that `useRetry` focuses the button of a notice that a failed retry mounts anew.

## Risks / Trade-offs

- [After a failed retry the person clicks an empty spot, so the focus is on the body, and the sections fail later] → The new "Try again" takes the focus. Accepted, because the focus was on no control and the alert is all that the page shows then.
