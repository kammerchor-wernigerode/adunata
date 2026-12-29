# Design

## Context

See the proposal for the motivation. Four sources give the running state today.

- `isSubmitting` of React Hook Form in the forms for members, projects, sections, gatherings and settings.
- `client/src/hooks/useSubmission.ts`, which most other actions use, also through `useDialogSubmission.ts` and `useRetry.ts`.
- State by hand: `busy` in `ResponseForm.tsx`, `confirming` in `SettingsForm.tsx`, `reading` in `AskedLineUp.tsx` and the state of the step "Check the change" in `GatheringForm.tsx`.
- State without a visible sign: the ref `moving` in the list of sections, `CalendarDownload.tsx`, the preselection in `ChoiceStep.tsx` and the hand-built stores `useInvitationSend.ts` and `useOverviewDownload.ts`.

The button that saves stands inside a disabled `fieldset` in every form with one, which disables the button too. The style sheet turns off every animation under reduced motion.

## Goals / Non-Goals

**Goals:**

- One store that says which action runs, which button started it, whether its sign shows and how it failed last.
- One component that turns this state into lock, sign, width, name and announcement.

**Non-Goals:**

- "Sign out" shows no sign. It is an item of a menu that closes with the press, and the issue names no text for it. It uses the shared store all the same.
- The export of a member stays a plain link. The browser handles that download, so the client does not know when it ends.
- The choice of the language is a select and no button.
- The skeletons of #709 and #710, a progress bar and changes before the server answers.

## Decisions

### One Zustand store for the state of every action

A new store in `client/src/hooks/` maps a key to the state of an action: the id of the pressed button, whether it runs, whether its sign shows and the last failure. `useSubmission` stays the one hook that starts an action and reads this store. `useDialogSubmission` and `useRetry` stay on top of it.

- Without an explicit key an action belongs to the mounted component. The hook makes its own key and removes the entry when the component unmounts.
- An action that outlives its page passes a key. These are the sending of invitations, with the gathering or the project, the download of the overview, with organizer and gathering, and the download of the calendar file, with the secret of the personal link and, on the page of a project, the gathering. The ids of their buttons are fixed, because an id from `useId` differs after a return.
- The guard against a second press reads the store in the same tick, so two presses before a render start one request.
- The store runs the timer for the first second itself. The component and the minimum time read the same moment, so they never disagree about whether a spinner appeared.

`useOverviewDownload.ts` keeps only the request and the rule for status 401. `useInvitationSend.ts` keeps the ticks that a send covers and whether the server has accepted it, in a Zustand store of `participation`, because these are facts about the invitation. Running and failure come from the shared store. `client/src/testing/stores.ts` resets both stores, which replaces `forgetSends` and `forgetDownloads`.

The mutations of TanStack Query were considered. They pause while the browser reports no connection, and they count every answer as a success, also one with status 500. Each action would have to undo both. A context above the router was rejected, because it is a second mechanism next to Zustand for state that outlives a page.

The entries hold ids and messages. An entry without a shared key ends with its component. An entry with one goes when its action succeeds, and a failure stays until the next press, unless its hook clears it earlier. The entries that outlive a page hold no name of a member, so the end of a session clears nothing more than today. The key of the calendar file holds the secret of the personal link, as the key of the page in the query cache does. Both stay in memory.

This needs no decision record. ADR 0039 already names Zustand for state that outlives a page, and the section "State of the client" holds the subject.

### Forms run their save through `useSubmission`

A form calls `submit` from the handler that React Hook Form runs after its check, and reads the running state from the hook and not from `isSubmitting`. The waits of the form of a gathering, such as the one for the list of projects, lie inside that action, so they lock as before. The question of the settings, the step "Check the change" and the dialog about new links use the same hook.

The disabled `fieldset` holds only fields. The row with the buttons stands outside of it, and where fields stand on both sides of the row the form has more than one `fieldset`. "Cancel" is locked by its own attribute. Where it is a link, the property `disabled` of the link of the router locks it, so the element is not swapped for a button any more.

### One component for the button

`client/src/components/` gets one component on top of the `Button` of shadcn. It takes the state from `useSubmission`, its own id, the key of its running text and an optional icon. It derives everything else. The button whose id the state names is locked with `aria-disabled`. The others that share the state are disabled. Its status region stands right after it and is always there.

- Label and running text share one grid cell, also in the button of the preselection and beside the arrows, so the wider one gives the width. The part that does not show is transparent and hidden from a screen reader, except for the label under a spinner, which stays the accessible name.
- Under reduced motion an `aria-label` gives way to the running text.
- The download is a link and the arrows show only an icon. Both take the same parts of the component and not a copy of its logic.
- A trigger of a dialog passes the state only while the dialog is closed. It keeps its colours, so its classes for a grey look while `aria-disabled` go.
- A hook next to `useCoarsePointer.ts` reads `prefers-reduced-motion` and follows a change, because the style sheet follows it too.

`spinner` comes from the command line tool of shadcn. Its own `role="status"` and its label go, because the region next to the button speaks. If #710 has added it by then, this change uses that one.

### The minimum of 500 milliseconds holds back the answer

The store offers one function that waits until no spinner is within its first 500 milliseconds. It is used in three places.

- `useSubmission` waits before it ends an action, and only for the spinner of that action. So a spinner elsewhere delays no failure.
- An action waits after its request and before the first visible effect of its own, such as closing a dialog, writing into the query cache, saving a file or opening a page.
- The query client waits before an answer reaches the cache, through the default option `persister`, which wraps every query function. Without this, the loaded list would replace "Try again" at once, and a page that loads right after a save would cut the spinner short.

The cost is that an unrelated load can wait up to 500 milliseconds if it ends right after a spinner appeared. While an answer is held back, the store lets no further spinner appear. Otherwise an action whose answer has arrived would start its own spinner while it waits for another one. The store does not know to which action a held answer belongs, so the spinner of an action that still runs can come up to 500 milliseconds late in that case. Passing the key of the action through every request was rejected, because the query client does not know it. Holding back only the queries of a retry was rejected, because the retry of a route loads through its loader and does not know them.

### Focus

`useFocusAfterSave` moves the focus to the pressed button when the lock begins, if the focus lies on a control that the lock disables or on none. That covers Enter in a field and the click in Safari, which does not focus a button. The mail field of the sign-in page is read-only and not disabled, so it keeps the focus as today. The question no longer moves the focus to its content.

The other rules of `user-interface` for the focus after a failure, a refusal and a retry stay. The parts of the code that only brought back a lost focus go where the tests show that nothing needs them.

### Failure of "Add to the line-up"

An action ends once the page shows its result. For "Add to the line-up" that is after the page has read the member again, and that read can replace the view that holds the button. So the section "Line-up" of the page of a member holds the action and the region with its failure, and both views stand inside it. The text then stays next to the new view until a question opens. The new view can appear before the action ends, so "Remove from the line-up" is disabled until then. Showing the text before the read, as `projects` described it, was rejected, because the new view would remove it before anyone reads it.

### Wording "disabled" in other specifications

Several requirements in `projects`, `responses`, `invitations`, `gatherings` and `member-roster` call the pressed button disabled while its request runs. "Lock of the pressed button" says that they mean the lock. Changing each of them was rejected, because the same sentence would then stand in many places.

### Smaller decisions

- The pressed arrow keeps its colour and only the others fade. The issue says that every arrow fades and also that the pressed button keeps its colour. The second is the rule for every button, and the approved prototype shows it that way.
- Actions that the table of the issue does not name use "Saving …" when they change stored data and "Sending …" when they send a mail. The preselection uses "Loading …". "Save and send new links" is a save.
- A resent cancellation carries no link, so "New link resent to {name}." would be wrong there. It gets the new text "Cancellation resent to {name}.", in German "Absage erneut an {name} gesendet."
- "Take back" already moves the focus to "At this gathering" when the list is gone, as "Focus after taking back" of `responses` requires. This change keeps it and adds no requirement.
- The calendar entry has a shared key with the secret of its link. A member with two personal links can open the other one in the same tab and come back while the download runs. State of the component would be gone then, and a second press would save the file twice.
- The card of a gathering on the page of a project shows "Add to calendar" in one of two places. So the card holds the action and the id of the button, and not the button itself. The page of an invitation shows it in one place and stays mounted when another personal link opens in the same tab. There a section with the secret of the link as its key holds them. Both name the secret in the key of the action, so nothing carries over to the other link.
- The key of a preselection counts the moves in the history. An answer that arrives after any move changes nothing today, also after a return to the same entry, so its lock must not follow either.

### Tests

A test holds the request with `client/src/testing/heldRequest.ts`, which learns to hold other methods than `GET`. Tests of the page set the first second and the minimum to zero through a helper in `client/src/testing/`, so they wait for a state. Only the test of the store checks the two times, with the fake clock of Vitest. Width and place need a browser. One end-to-end test checks them with a held route, with and without reduced motion.

### Architecture documentation

- `docs/arc42/08-cross-cutting-concepts.md`, section "State of the client": a row for the state of an action, meaning whether it runs and how it failed, with the shared store as its place. The sentence that the table does not cover it goes. The reason and the rejected mutations stand below the table. The rule that a store belongs to its owner names the shared block as the owner of this one.
- `docs/arc42/11-risks-and-technical-debt.md`: the entry about the sending of invitations and the download of an overview goes.

## Risks / Trade-offs

- [The change touches every form, and moving the buttons out of the `fieldset` can shift the layout] → The groups in `tasks.md` go form by form, and the existing tests of layout and focus stay.
- [Many tests read the property `disabled` of the pressed button] → They check `aria-disabled` instead. No test loses its check that a second press sends nothing.
- [A label that is transparent under the spinner cannot be read by a sighted person] → Accepted by the issue, which prefers it to a button that grows.
- [A short label with a long running text makes some buttons wider than today, also at rest] → Accepted by the issue, because nothing moves then. A button never gets wider than its container and wraps instead.
