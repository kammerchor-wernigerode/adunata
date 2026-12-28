## Context

See proposal.md for the motivation. `OrganizerFrame.tsx` measures its room and draws one block, a grid with `OrganizerSidebar` in the wide form and a column with a header in the narrow one. `PageBody.tsx` renders `main` for both frames, after the navigation. `RootLayout.tsx` moves the focus through `focusArrival` when the path changes and leaves it alone on the first page. So the skip link matters on a first load, after a reload and after a link from a mail.

Two places depend on the state of the history entry. `useArrivalNotice.ts` drops a notice when a step in the history arrives on the same path without its state, and `useChoice.ts` keeps the flow of an invitation there. A plain link to a fragment adds an entry with empty state, which would break both.

## Goals / Non-Goals

**Goals:**

- One link in the shared frame, so that no page needs code of its own.

**Non-Goals:**

- Any change to the breadcrumbs. They stand between navigation and `main`, so the link skips them like the navigation.
- A skip link on pages in the narrow frame, where at most one link and the language select stand before the content.
- Any change to `focusArrival` or to the focus after a change of the page.

## Decisions

The issue settles text, target, mechanism, visibility and place. The points below say how they fit the code.

**A component `SkipLink` in `client/src/app/`, rendered as the first child of the block in `OrganizerFrame`.** It stands before the condition that picks sidebar or header, so it keeps the focus when the form changes. Every page in the frame of the organizer area gets it, including error pages and unknown addresses with a session. A place in `RootLayout` would also reach the public pages.

**The position comes from the block, not from a calculation.** The link has `position: fixed` with `top: 1rem`, a horizontal margin of 1rem and no `left` or `right`. The browser then starts it at the edge of the block that holds it, in the grid as well as in the column, and limits its width to the window minus the margins. A trial in Chromium gave 16, 336 and 656 px at 1280, 1920 and 2560 px, and 32 to 288 px at 320 px with text at 200 %. The alternative, a `left` calculated from the widths of window and block, repeats the widths and is wrong when the room of the area is narrower than the window. A container with `transform` or `contain` around the block would break the fixed position, and there is none today.

**The look is the shadcn `Button` with `asChild` and the variant `outline`**, as the prototype draws it. The button has a fixed height and does not wrap, so the link overrides both with a minimum height of 2.75rem and normal wrapping. The global rule for `:focus-visible` gives the ring. The margin of 1rem leaves room for its 4 px, also with forced colours.

**Hidden means `sr-only` while neither `:focus` nor `:active` holds.** `display: none` and `visibility: hidden` would take the link out of the order of Tab. Without `:active`, a press with the pointer on the visible link can get lost in WebKit. The minimum height applies only to the visible form, so that the hidden link measures 1 px.

**The link is a plain `a`, not the `Link` of the router.** Its handler prevents the default, sets `tabindex="-1"` on `main`, focuses it and removes the attribute once the focus moves on. A `blur` also fires when the window loses the focus while `main` stays the active element. The attribute then stays, so that a person who returns to the window is still at `main`. `focus()` scrolls to a `main` that starts below the top of the window, but leaves the page where it is when `main` starts above it and fills the window. Only then the handler calls `scrollIntoView`. A press with Ctrl, Cmd or Shift stays with the browser, which opens a tab or a window as for every link. A permanent `tabindex` would let a click anywhere on the page focus `main`. The `id` of `main` is one constant in `client/src/app/frame.ts` that `PageBody` and `SkipLink` share. Both frames carry it, because both use `PageBody`.

**`main` gets `outline-none`.** The utility `outline-hidden` would bring an outline back under forced colours. The requirement "Focus indicator" speaks of controls and `main` is none, so that requirement stays as it is.

**The dialog "Menu" needs no code.** It is modal, keeps the focus inside and hides the rest of the page from assistive technology. A test holds it.

**Documentation and records.** Section 8 of `docs/arc42/`, "User interface", gets one rule: the frame of the organizer area starts with a skip link that moves the focus by script, because a link to a fragment would drop the state of the history entry. The building blocks of section 5 and the terms of section 12 stay as they are, because the frame already stands there. None of these decisions needs a record, since section 8 holds their subject and no existing record changes.

## Risks / Trade-offs

- [VoiceOver on iOS may throw the focus back, as the open bug 295549 of WebKit describes for links inside a page] → Nobody has tested it, and whether `focus()` avoids the bug is unknown. The pull request names the test as open.
- [On a short page nothing visible happens after Enter] → Accepted, because an outline around the whole main area marks something nobody can operate. The next Tab shows the focus.
- [axe could report the link outside a landmark or its target as not focusable] → The existing test with axe covers both forms and has to stay free of violations without a disabled rule.
- [The changed requirement "Landmarks and order of the focus" comes from the change `move-navigation-into-sidebar`, and `show-breadcrumbs-below-first-level` changes it too. Both are merged and not archived] → Archive both first, in this order. The text here holds the text about the breadcrumbs as well, so that archiving this change drops nothing. Until then `openspec validate` prints a note about the missing header, and the change is still valid.
