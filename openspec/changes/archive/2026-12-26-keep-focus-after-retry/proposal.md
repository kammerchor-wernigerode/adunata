# Proposal

## Why

Someone who works with a keyboard or a screen reader presses "Try again", in German "Erneut versuchen", after a part of a page failed to load. When the retry succeeds, the alert and its button disappear and the focus falls to the body of the page. A screen reader then announces nothing and has lost its place next to what has just loaded. Only the settings pages of the instance move the focus to a heading today.

## What Changes

- After a successful "Try again" in the alert of a part of a page, the focus moves to the heading of that part. A part without a heading of its own uses the main heading of the page.
- This holds for the list of sections, the form of a section, the question about the deletion of a section, the invite pages of a project and of a gathering, the asked members, gatherings and line-up of a project, the list of members and the list of gatherings.
- When the part has nothing to show after the retry and its heading is gone, the main heading takes the focus.
- Someone who moved the focus elsewhere during the load keeps it there. Someone who retries two parts gets the focus at the part retried last, also when the other one fails again first. A retry never moves the focus to "Try again" of a part it did not load, and it moves no focus at all once its page was left or another page was already opening at the press. A retry that fails again keeps the focus on "Try again".
- The build fails for a use of the alert that names no heading.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: gains requirements for the focus after a retry of a part of a page.
- `instance-settings`: its focus rule after a repeated load refers to the general one and names only the headings. The behavior stays the same.

## Impact

- `client/src/hooks/useRetry.ts`, which tells whether a later retry still loads and holds back the focus of an earlier one, with its caller `client/src/components/RouteError.tsx`
- `client/src/hooks/useSubmission.ts`, which takes a condition for the return of the focus
- `client/src/lib/resultRendered.ts`, the wait for the rendered result
- `client/src/components/LoadFailed.tsx` and its ten callers under `client/src/routes/_organizer/` that name no heading yet
- The two pages that render the form of a section
- Integration tests of these pages
- The accessibility rules in section 8 of the architecture documentation
- No change to the API, the server, the texts or the dependencies
