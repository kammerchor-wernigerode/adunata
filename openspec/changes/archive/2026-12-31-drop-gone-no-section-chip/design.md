# Design

## Context

See proposal.md for the motivation. `MemberListPage` in `client/src/routes/_organizer/members/index.tsx` derives the chosen chips from the address with `chosenSections`, which leaves out `none` while the chip is not on the page. It writes the derived value to the store in `client/src/roster/memberListStore.ts` for the way back, but never to the address. While the list is not loaded, the raw value of the address goes to the store. All three points of the issue come from the address that keeps `none`.

`changeSections` in the same file already changes the address without a new entry, a scroll or a reload. It sets `chipNavigation.chosen` and navigates with `replace: true`, `state: true` and `resetScroll: false`. The state holds the name for the alert after a deletion. `changeSections` also sets the page to 1.

## Goals / Non-Goals

**Goals:**

- One rule on the member list covers all three points, so neither the form nor the store needs a case of its own.

**Non-Goals:**

- Values of `sections` that name no existing section, such as `999`, stay in the address. They do not filter today, and the id of a deleted section never returns by itself.
- Older entries of the history keep their address. An organizer who goes back to an entry with `none` while a member has no section gets the chip on, as "Back to an entry with other chips" of `member-roster` says.
- The filter "Show" and the search do not change.

## Decisions

### The member list cleans its own address

An effect of `MemberListPage` navigates to the address without `none` when the list is loaded, the address holds `none` and `chosen` does not. It takes the other values from the raw parameter, so only `none` goes. It shares the navigation with `changeSections`, without the step to page 1. The page then stays by itself, because `chipsChanged` compares the derived chips and those do not change.

This also covers the return from the form. The loader of the list waits for the members after a save or deletion, the list mounts at the old address and cleans it. It covers the failed load too, because the address has lost `none` before a later load can fail.

Alternatives: `memberListSearch()` or `MemberForm.tsx` could work out the value before the return. That repeats the rule and leaves the open list broken. Remembering in the store that the chip was gone keeps an address that disagrees with the page.

No decision record is needed. The rule belongs to one page, and the concept of client state in `docs/arc42/08-cross-cutting-concepts.md` already holds its subject.

### The cleaning waits until the router and the queries rest

The effect acts only while the router is idle, neither the members nor the sections are being fetched and the last reload of both succeeded.

- While another page loads, the member list is still mounted. A navigation to `/members` at that moment would cancel the one the organizer chose.
- Back or Forward to an entry with `none` shows the members of the cache first and reloads them in the background. Cleaning on the old data would drop a chip that the answer is about to bring.
- A reload that fails leaves the old data on the page under the warning about the last state. Those data say as little about the chip as during the reload, so the address keeps `none` until a reload succeeds. `outOfDate` in `client/src/lib/source.ts` already tells this state.

The alternative of cleaning at once needs less code, but breaks all three cases.

No decision record is needed. The rule belongs to one page, and "State of a source of data" in `docs/arc42/08-cross-cutting-concepts.md` already holds its subject, namely that data are out of date after a failed reload.

### The dialog "Menu" ignores a change of the address in place

`OrganizerMenu` closes on every navigation that changes the address, and closing moves the focus. The cleaning can happen behind the open dialog, for example after a reload when the window gets the focus. The dialog therefore ignores a navigation that keeps both the path and the entry of the history. It compares the index of the entry, as `client/src/router.ts` does. Nobody can start such a navigation from the dialog without the choice of a link, and `closeAfterChoice` closes the dialog for that.

A chip or "Reset" that the organizer chose just before opening the dialog keeps the path and the entry too, and its navigation may still wait for the check of the session. The dialog therefore notes whether the router is loading as it opens and closes when that navigation arrives with another address. A cleaning that starts later cannot be taken for it, because it waits for an idle router. A cleaning that already runs as the dialog opens closes it, as every page does that was still loading then. This is accepted, because the cleaning only takes time when the session has to be checked.

Alternatives: Ignoring every navigation that keeps the path breaks the scenario "Same page without its filter" of `user-interface`, where the dialog closes once the page without the filter has loaded. Holding the cleaning back while the dialog is open makes the list depend on the frame, and the chip could turn itself on in the meantime.

No decision record is needed. The rule belongs to one component of the frame, and "User interface" in `docs/arc42/08-cross-cutting-concepts.md` holds the subject of dialogs and leaves the behaviour of a single one to the capability `user-interface`.

### Architecture documentation

No section of `docs/arc42/` changes. The address stays the place of the chips, as the table of client state in section 8 says.

## Risks / Trade-offs

- [An organizer leaves the list in the moment between the disappearance and the cleaning, and the entry in the history keeps `none`] → The list cleans the address when the organizer comes back, unless a member without a section exists again by then. The chip is on in that case. This is accepted.
- [The cleaning sends the loader into another load] → It uses `chipNavigation` as a chip does, and the first scenario checks that no request for the members follows. The guard of the organizer area may still check the session when its last answer is older than a minute, as on every navigation. The effect that subscribes `startLoad` has to run before the cleaning on the first mount, so it stays above it.
- [The cleaning loops] → After the navigation the address holds no `none`, so the condition is false.
