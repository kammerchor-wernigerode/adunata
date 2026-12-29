# Design

## Context

`client/src/lib/browserStorage.ts` holds the adapter `browserStorage` and `followOtherTabs`. `client/src/routes/_organizer/gatherings/-components/orderStore.ts` is the first store on it and the pattern for this change. `client/src/testing/stores.ts` resets the stores, and `renderApp` calls it, so each render acts as a reload.

The client learns of the end of a session in four ways. `useSignOut.ts` gets status 204 for the sign-out. `expiredSession.ts` watches the query cache and sees each answer with status 401, both of the session and of other queries. Today it acts on the session only when it turned from 200 to 401, so it ignores a page that loads after the session has ended. The forms for members, projects, sections, settings and gatherings learn of it from a save that answers 401. They only open the sign-in page, and the query cache sees nothing of it while the last answer of the session still counts as fresh. A preselection of the step "Choice" loads its members without the query cache, so an answer 401 only shows there that the preselection failed.

## Goals / Non-Goals

**Goals:**

- One way to keep state that outlives a page, with no `Map`, set of listeners or `useSyncExternalStore` left in the five modules.
- No stored choice of an invitation after the end of the session.

**Non-Goals:**

- `useInvitationSend.ts` and `useOverviewDownload.ts`, the language in `client/src/l10n/bundle.ts` and new state of the client.
- Copies of a choice in the browser history.
- A migration of stored data, or a new way to detect the end of a session.

## Decisions

### Files, keys and stored forms

The modules keep their file names. A new name would change `dev/comments-baseline.json`, and the name says nothing wrong. New code holds no comments, and comments of replaced code go with it.

The three preferences and the sent invitations keep their keys and stored forms, so `parse` and `format` of each store read and write what is there today. Only the stored choices change their form. The old entries stay unread in the session storage of a tab that was open during the update, so a reload after the update loses the ticks, the search and the view of a choice in progress. The issue accepts this loss. They hold ticked members and a search text too, so the clearing at the end of the session removes them by the prefix of their keys.

A record such as the open years is wrapped in a field, for example `{ choices }`. `setState` and the merge of `persist` are shallow, so a bare record would never lose a key.

### Preferences of the device

- The three keys of the open years get one store each from one small function in `pastYearsStorage.ts`. The specification keeps the sections apart. A single store with one key would lose that. `PastYears` receives its store instead of a key.
- `staffingStorage.ts` holds `boolean | null`, where `null` stands for no choice. Opening the page writes nothing.
- `lineUpStorage.ts` drops its copy in memory and its flag for a refused write, because the store does both. Its writing function takes the group and the new state and builds the new record itself.
- All of them call `followOtherTabs`. A store reads the storage only once, so without it a page opened later would miss the choice of another tab, which it reads today when it mounts. As a result an open page follows at once and a stored choice of another tab replaces a refused one. The deltas for `gatherings`, `responses` and `projects` say so, as the capability `gatherings` already does for the order.

### Stored choices in one store

`storedChoices.ts` holds one store with the choices by history entry, in the session storage under one key. One persisted store per entry was rejected, because it needs a map of stores by hand and a search through the keys to clear them. The cost is that each change writes the choices of all entries of the tab, which are few and small.

`storeChoice` still tells `useChoice.ts` whether the browser took the choice, and the fallback to the history entry stays as it is. The adapter reports a refusal through `onRefusal`, and the store records it in its own state. The store must also hold these two rules:

- After a refused write the session storage must not hold the older choice of that entry, because a reload would prefer it to the newer one in the history entry. The browser keeps the old value when `setItem` throws, so the store removes the key first.
- The stored choices of the other entries survive a refusal because of a full storage. After the removal the store writes again without the refused entry. `browserStorage` ignores a refusal inside `onRefusal`, so this cannot loop. An entry counts as stored again once a later write of it succeeds. A storage that refuses every write but allows a removal also loses the stored choices of the other entries on a reload, because all entries share one key. No common browser is known to do that, so the store does not handle it.

`useChoice.ts` selects the choice of its entry from the store and drops `useSyncExternalStore`.

### Sent invitations stay after the session

`sentInvitations.ts` becomes a store in the session storage. It holds only random keys of history entries and no personal data, so it is not cleared. Clearing it would harm. Going back to the step "Check" of a sent invitation would then show the ticks from the history entry again.

### Clearing at the end of the session

`storedChoices.ts` exports one function that empties the store and removes its key and the keys of the old form. It is called in four places:

- `useSignOut.ts` after status 204. A failed sign-out clears nothing.
- `expiredSession.ts` for every answer with status 401 that it sees, also for the first answer of the session after a load. The redirect keeps its present condition. Without the first answer, a reload after an unnoticed end would leave the choices in the session storage for the next person.
- Each of the five forms when its save answers 401, before it opens the sign-in page.
- `ChoiceStep.tsx` when the request of a preselection answers 401. The step stays open and shows its error notice as before, because #714 decides how such a request leads to the sign-in page.

The forms clear directly instead of checking the session again. A check that fails would leave the choices, although the form opens the sign-in page. A check that answers 401 would send an organizer who left the form for a gathering during the save to the sign-in page and discard new input. The next answer 401 that the subscription sees leads there anyway.

The store counts its clearings. A preselection of the step "Choice" compares the count from its start with the one at its answer and ticks nobody when they differ. Otherwise an answer that arrives between the clearing and the change of the page would store ticks again. A preselection that fails still shows its error notice.

This adds no detection, because the client sees each of these answers already. `client/src/app/` may import from `client/src/participation/`, as the levels in `client/scripts/structure.mjs` say. A registry for stores to clear was rejected, because one store needs it.

### Tests

`client/src/testing/stores.ts` resets the five stores too, so `forgetLineUpOpenInMemory`, `forgetChoicesInMemory` and `forgetSentInMemory` go. The existing tests of behaviour stay with these adjustments:

- Two tests in `projects.integration.test.tsx` open a second project through a second `renderApp` while the storage is blocked. That now acts as a reload, so they navigate with the router of the first render instead, as the test of the order does.
- The cases for invalid data in `storedChoices.test.ts` write the new stored form.
- The unit tests of `staffingStorage.ts` and `lineUpStorage.ts` keep their cases and use the stores. The case that changes the storage without an event sends the `storage` event. The two cases about copies of the memory in `lineUpStorage.test.ts` go. They test the copy built by hand, and no caller hands in or changes a record any more.

A test of the end of the session must not render again before it checks the step "Choice", because the new render would reset the memory and hide a missing clearing.

### Documentation and decision records

- `docs/arc42/08-cross-cutting-concepts.md`, section "State of the client": the language is the exception to the row for a preference of the device, with the reason that it is a single value read before React renders. The stored choices of an invitation are the exception to the rule that a store accepts the older forms of its data.
- `docs/arc42/11-risks-and-technical-debt.md`: the entry about modules that keep state by hand gives way to one entry for each problem that is still open, each with its mitigation. These are the copies of a choice in the browser history, the stored choice that stays in other tabs after a sign-out, and the state of a running or failed request in `useInvitationSend.ts` and `useOverviewDownload.ts`.

No decision needs a record. The section "State of the client" holds the subject, and ADR 0039 stays as it is.

## Risks / Trade-offs

- [The history still holds ticks and search after the session ended. "Continue" always copies the choice into the entry of the step "Check", also while the session storage works, and a page cannot change other entries of its history] → Out of scope by decision of the issue. The entry in the risks names it.
- [While the browser refuses to write to the session storage, the entry of the step "Choice" holds the latest choice in the browser history and shows it again after a new sign-in] → Out of scope by the same decision. The entry in the risks and the delta for `invitations` name it.
- [Another organizer signs in in the same tab while the old session still works, so the client never sees an end] → Accepted. A comparison of the organizers would be a detection of its own.
- [A sign-out in one tab does not reach the other tabs. Each of them clears once a request there shows that the session has ended, and keeps its choice when another organizer signs in before that] → Accepted. A message between tabs would be a detection of its own, which #714 decides. The operator documentation and the risks name it.
- [Other actions, such as sending the invitations, check the session again after a failure and clear through the answer 401 of that check. If the check fails, the choices stay until a later request that the subscription sees answers 401] → Accepted. The one mechanism of #714 replaces these checks.
- [The page stays visible for a moment until the sign-in page has loaded, and a tick in that time is stored again] → Accepted. The check of the session that follows a sign-out or a query with status 401 clears once more when it answers 401.
