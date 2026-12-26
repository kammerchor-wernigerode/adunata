# Design

## Context

See proposal.md for the motivation.

- Both invitation pages, `client/src/routes/_organizer/projects/$projectId/invite/index.tsx` and `client/src/routes/_organizer/gatherings/$gatheringId/invite/index.tsx`, keep `pending` and `failed` in the state of the component through `useSubmission`. Both routes set `remountDeps` to their parameters, so a jump to another invitation and back mounts the page anew without them. The request and the code after it go on.
- The router updates the location first and keeps the old page mounted until the loader of the next one is done. `useChoice` then returns `isCurrentPage` as false, no step and an empty choice. This keeps the page from showing or sending the ticks of another invitation. Both pages compute `shown` as `choice` from it, which gives the wrong heading.
- After a successful send, the page of a project first goes back to the entry of the step "Choice" and then opens the page of the project. In between, the location is that of the invitation page itself, so `isCurrentPage` is true and the step is "Choice".
- `-sentInvitations.ts` and `storedChoices.ts` already keep state outside of the pages, in a module with listeners that `useSyncExternalStore` reads.

## Goals / Non-Goals

**Goals:**

- One mechanism in `client/src/components/invite/` for both pages.

**Non-Goals:**

- No protection on the server against two requests, for example from two tabs or after a reload.
- No notice about a failed send on pages other than the step "Check".
- No change to `useSubmission` or to other pages that use it.
- No change to what the page does while it is left from the step "Choice".

## Decisions

### Keep the sends in a module outside of the pages

A new module in `client/src/components/invite/` keeps at most one send per gathering or project, with its ticks and its state. The states are running, answered with success while the next page opens, and failed. A successful send removes its entry at the end. A hook reads the entry with `useSyncExternalStore`, as `-sentInvitations.ts` does. The key names the kind and the id, because a gathering and a project can have the same id.

Both pages take `pending` and `failed` from there. They still run the request through `useSubmission`, which returns the focus to the button and checks the session after a failure. A press while a send of the same gathering or project runs returns before `submit` and leaves the state alone. That check reads the module and not the rendered state, so two presses in a row send once.

The entry lives in memory only. A reload ends the request in the browser, so nothing has to survive it.

- The mutation cache of TanStack Query was the alternative. It survives the change of page too, but it holds no state between the answer of the server and the opened page, which the heading needs, and it drops a failure after a while.
- Dropping `remountDeps` was another. The page of one invitation would then carry its notices into the next.

### One send per gathering or project

The button is disabled for every step "Check" of the gathering or project whose send runs, also for a second selection with other members. Two sends for one project could otherwise mail a member of both selections twice. A selection for the same project keeps its ticks and waits only for the answer.

### Show a failure only with the ticks of the failed send

The alert shows while the ticks of the page equal those of the failed send, regardless of their order. An organizer can go back with the browser and change the ticks while the send still runs. The entry then takes the changed ticks along with those it was started with, so the alert shows with either of them once the send has failed. Otherwise the organizer would not learn that the first selection was not sent. It follows the ticks per entry of the history. The first change in an entry during the send decides. The entry is followed when its ticks before that change are not empty and belong to the send, and then every later change there counts, also after the last tick was removed. A selection begun anew starts empty in an entry of its own, so it is not followed. A change of the ticks after the failure removes the failed entry, also when the same ticks come back. This replaces the `reset` that the page of a project calls today, and the page of a gathering gains the same behavior. A selection begun anew shows no old alert unless its ticks are those of the failed send or those they were changed to, as after "Invite again". The members of the failed send are then still without a mail.

Tying the failure to the entry of the history was the alternative. An organizer who went back to the step "Choice" during the send and pressed "Continue" again gets a new entry and would never see the failure.

### End the send before the lists load again

The send ends once the next page has opened and, for a project, once `recordSent` has marked the entries of the invitation as sent. The queries are marked stale at that moment without waiting for them. Today the page waits, which harms nobody because the state dies with the page. With shared state, a slow list would keep "Send" disabled for the next invitation.

The page of a gathering tells from the list of invitations who is invited already. Until that list has loaded again, it would offer the members just invited a second time. So the page adds them to the cached list before the send ends. The added entries carry only what the client knows, and the answer of the server replaces them. The page of a project needs nothing like it, because it offers asked members again on purpose.

### Keep the last own step on display

`useChoice` remembers the step and the choice it returned last while the page was the current one. When the page is being left from the step "Check", it returns them instead of no step and an empty choice, and both pages show the step "Check" with both buttons disabled. The buttons look the same as during a send. When the page is left from the step "Choice", the step stays hidden as today, because its controls would act on the entry of the next page.

The ticks shown never come from the location of another page, so the protection against inviting the wrong members stays. On the page of a project, the flag of a sent invitation belongs to the entry of the location as well, so it counts only while the page is the current one.

The page of a gathering leaves out members who are invited already. The list of invitations can load again while the next page still loads, and it then holds the members just invited. So the page also remembers the list of invitations it used last while it was not being left, and uses that one while it is being left. The step "Check" then keeps exactly its members, and a step "Choice" whose ticks name only invited members does not turn into the step "Check".

### Hold the step during the way back after a send to a project

From the answer with status 201 until the send ends, the page of a project treats itself as being left, although its address is current. So it keeps the step it showed when the answer arrived. The module holds this state and not the component, because after a jump away and back the send belongs to an earlier mount of the page. An organizer who went back to the step "Choice" with the browser during the send still sees that step until the answer arrives, as today. `openProject` keeps its order of steps in the history.

Opening the page of the project without going back was the alternative. It would leave the step "Check" of a sent invitation in the history.

### Architecture documentation

Section 8 of arc42, `docs/arc42/08-cross-cutting-concepts.md`, gains one rule in its table about the user interface. A request that must not run twice and whose page can mount anew keeps its state outside of the page. No other section changes.

No decision needs a record. The rule has its place in section 8, and the other decisions are details of the invitation pages.

## Risks / Trade-offs

- [A send that never ends keeps the button disabled] → The way back in the history has a limit of 500 ms, and the router resolves a navigation also when a later one replaces it. A reload clears the state.
- [The state in the module outlives a test] → A function clears it after each test, like `forgetChoicesInMemory`.
- [A failed send stays in memory until the ticks change, another send starts or a reload] → It holds only ids of members and shows only with the same ticks.
