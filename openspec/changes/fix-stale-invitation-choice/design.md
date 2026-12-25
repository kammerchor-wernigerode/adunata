# Design

## Context

See proposal.md for the motivation. `ChoiceStep` serves the invitation to a gathering and to a project. It stays mounted while the history moves between two entries that both show the step "Choice".

- `useChoice` reads the choice of an entry from `storedChoices.ts`, which keeps it in memory and in the session storage under the key of the entry. Without a stored choice it falls back to `invite` in the state of the entry. `writeChoice` swallows a refused write, so a reload finds nothing stored and shows the choice the entry started with.
- The first change at the address of the step "Check" calls `leaveCheck`, which replaces the entry. The router gives the replacement a new key and keeps its position `__TSR_index`.
- `ChoiceStep` resets `shownSelected` when the key changes, but not `applied`, `preselectionFailed` and `noneChosen`.
- The pages take `step` from the match of the route and the choice from the location. The router updates the location first and the match only once the loader is done. So the first tick at the address of the step "Check" shows the step "Check" for a moment, which mounts `ChoiceStep` anew and loses its notice and the focus.
- The rows of the view "Selected" come from `shownSelected` without the filter `tickable` that the status line uses.

## Goals / Non-Goals

**Goals:**

- One fix in the shared step for both kinds of invitation.
- The page keeps its notices and its focus when the first change replaces the entry.

**Non-Goals:**

- No change to how the marker of a sent project invitation is stored in `-sentInvitations.ts`.
- No notice to the organizer that the browser refuses to store.
- No removal of ticks of invited members from stored choices. The page ignores them, as it does today.

## Decisions

### Filter the rows of the view "Selected" by `tickable`

`inView` takes only members of `shownSelected` who are in `tickable`. The empty text follows, because it depends on `inView`. A member whose tick is removed while the view is open stays tickable and keeps the row. Filtering when `shownSelected` is set was the alternative. It misses a member who gets invited while the view is open and the lists load again.

### Identify the entry by its position in the history

`useChoice` returns `state.__TSR_index` as `position`, and `ChoiceStep` resets the three notices together with `shownSelected` when it changes. A replacement keeps the position, and a move between two entries always changes it. So the notice of a preselection applied at the address of the step "Check" survives without a special case. The key of the entry stays the key of the stored choice.

Alternatives: A remount per entry loses the notice and the focus, as the issue states. A marker in the state that `leaveCheck` passes on would have to be removed again on each way to a new entry.

### Take the step from the location

`useChoice` returns `step` from the location of the router, next to the choice of the same location, and both pages use it instead of `Route.useSearch`. So step and choice always belong to the same entry, and the first change at the address of the step "Check" keeps `ChoiceStep` mounted. Without this, the notice and the focus get lost whatever `ChoiceStep` resets.

### Offer the steps only at the address of their own page

The router updates the location first and keeps the old page mounted until the loader of the new one is done. During that time the choice of the location belongs to another gathering or project than the page. So `useChoice` compares the route and the parameters of the location with those of the page and returns `isCurrentPage`. While they differ, both pages show neither step, `useChoice` returns no step and an empty choice, and the page of a project leaves the entry of a sent invitation alone.

- Hiding only the step "Check" was the alternative. The step "Choice" would then show the ticks of the other invitation, and a tick there would change the entry of the other one.
- Keeping the last choice of the page on display was another. Its buttons navigate from the new location, so "Continue" would carry the ticks into the other invitation.
- Comparing the addresses as text would hide the steps for good at an address in another case, which the router accepts too.

Both routes set `remountDeps` to their parameters. Without it the page of one gathering or project becomes that of the next and keeps its state, such as the alert about a failed send. Two entries of the same invitation keep the page mounted, so the notice and the focus survive the first change at the address of the step "Check".

### Drop a preselection that finishes after a move

`ChoiceStep` counts the moves between entries. `applyLoaded` remembers the count at its start and does nothing when it differs at its end, next to the check for an unmounted step. Otherwise its ticks and its notice would land on a selection it was not chosen for. A replacement keeps the position, so a tick set at the address of the step "Check" while the preselection loads does not drop it. Comparing the positions was the alternative. It misses a move back and forth, after which the position is the same again.

### Fall back to the state of the history entry

`storeChoice` reports whether the session storage took the choice. When it did not, `useChoice` writes the choice as `invite` into the state of the current entry, where a reload reads it already. `storeChoice` still updates the memory first, so the page renders at once. A later write that succeeds wins after a reload, and a refused write leaves no older choice behind, because `writeChoice` removes it first.

The write calls `router.history.flush()` and then `History.prototype.replaceState` on `window.history` with the current state plus `invite`, without a new address. It happens only while `window.history.state` carries the key of the entry. A thrown error is caught, because browsers limit how often a page writes.

- `router.history.replace` and `navigate` were the alternatives. Each gives the entry a new key and starts a navigation, which runs the loaders again and lets the search field lag behind the typing.
- `window.history.replaceState` is the version the router has wrapped. It starts a navigation too, so the call goes to the prototype.
- Writing to the history on every change, also with a working storage, would run into the limit of browsers.
- Starting empty after a reload would keep a removed tick away but lose every other change.

### Write to the history at most 50 times within 30 seconds

Browsers count these writes against the same limit as the entries that the router adds. When the browser refuses an entry of the router, `@tanstack/history` keeps it queued and schedules no later write, so the page and the address get out of step and "Back to the choice" would leave the invitation. Browsers allow 100 writes or more within such a period, so the bound leaves at least half of them to the router. Only a write that the browser accepted counts. A change beyond the bound stays in memory only until the next accepted write. "Continue" writes the choice into the entry of the step "Choice" outside of the bound when it leads to the step "Check", because the organizer leaves the entry then and "Back" after a reload would show an older choice. It costs one write next to the entry that the router adds. "Continue" without a tick only shows the alert and writes nothing. The organizer stays in the step "Choice" and can press it any number of times, so a write there would go around the bound. A reload then behaves as after any other change beyond the bound. A delayed write was the alternative. It loses the last change when the organizer moves on or reloads before it runs, which is the common case and not the rare one.

### Allow the ticks of a sent invitation after a reload without session storage

The marker of a sent project invitation cannot reach an entry that is not the current one, and without session storage no other place in the browser holds it across a reload. So the delta of `projects` states the exception. Emptying the entry of the step "Choice" on "Continue" was the alternative. It loses the ticks for everyone who reloads the step "Check" and goes back.

### Architecture documentation

Section 8 of arc42, `docs/arc42/08-cross-cutting-concepts.md`, holds the rule that unsaved input lives in the session storage and that a page writes to the history only for a step of its own. The rule gains the fallback. No other section changes.

No decision needs a record. The fallback has its place in section 8, and the other decisions are details of one component.

## Risks / Trade-offs

- [The browser refuses the session storage and the organizer makes more than 50 changes within 30 seconds] → The memory keeps the choice until a reload, and the next accepted write or a "Continue" that leads to the step "Check" stores the whole choice.
- [`__TSR_index` is a field of the router] → It is part of the exported type of the state, so a removal fails the type check.
- [Without session storage, the marker of a sent project invitation is lost on a reload, and the entry of the step "Choice" can now show its ticks again] → The entry of the step "Check" already behaves so today. It needs a send that could not replace the entry, for example because it ended on another page. The rows of the members just invited say "invited again", and the step "Check" counts them as asked.
