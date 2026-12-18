## Why

The work on the asked members left three faults on the page of a project, the page of an asked member and the invite page of a project. Buttons stay disabled after a failed read, the page of a project shows two alerts for a moment, and the invite page can leave its flow by itself after a send. Some tests of the page of a project pass while the behaviour they guard breaks.

## What Changes

- "Add to the line-up" and "Stop asking" on the page of an asked member become usable again once the read after "Add to the line-up" ends, also when that read fails or throws.
- The section "Asked" with its error shows only once the line-up and the sections have loaded. While the sections still load it shows nothing, so a failed load of the sections never adds a second alert.
- After a successful send the invite page of a project goes back in the history only while the step "Check" is still the current page, and decides this when the request answers. It never overwrites an entry outside the invite flow, and the cleanup of the history never keeps "Send" disabled or turns the send into a failure.
- New tests cover each of these, a cached empty line-up under refetch and "Try again" after the asked members and the sections both failed. The tests of one alert and the test of the open section after a refetch read the page after the wait, not from nodes captured before it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: the requirements on reading the member again after "Add to the line-up", on the section "Asked" while the line-up loads, on the errors of the sections "Asked" and "Line-up", and on the history after sending the invitation to a project.

## Impact

- `client/src/routes/_organizer/projects/$projectId/members/$memberId/-components/AskedLineUp.tsx`
- `client/src/routes/_organizer/projects/-components/ProjectAsked.tsx`
- `client/src/routes/_organizer/projects/$projectId/invite/index.tsx`
- `client/src/routes/_organizer/projects/$projectId/invite/-sentInvitations.ts`, which keeps the ids of sent invitations in the session storage of the tab
- `client/src/hooks/useArrivalNotice.ts`, so the page of the project shows the alert of a send that ends while that page is already open
- `client/src/routes/_organizer/projects/$projectId/index.tsx`, which moves the focus to that alert
- `client/src/router.ts`, whose history state names the invitation an entry of the invite page belongs to
- The integration tests next to them: `member.integration.test.tsx`, `projects.integration.test.tsx` and `invite.integration.test.tsx`
- No change to the server, the API or the texts.
