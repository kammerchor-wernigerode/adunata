# Design

## Context

`OrganizerFrame.tsx` draws the sidebar and the column of the page in a block of at most 80rem. `PageBody.tsx` gives `main` and the footer `max-w-frame` and wraps `main` in the container `page`. `NarrowColumn.tsx` holds a page at 34rem. The container `page` is at most 64rem wide, so it cannot tell how much room the window has beyond the block.

Two of the four pages decide late whether the right group has content. `ProjectsField` returns nothing when no project may be offered, for example when all projects are past. `TakeOffGathering` returns nothing without a line-up.

The changes `give-organizer-area-one-frame` and `move-navigation-into-sidebar` are merged and not archived. This change modifies requirements of both, so they have to be archived first, in this order.

## Goals / Non-Goals

**Goals:**

- One component that places two groups, and no page that states a width or a breakpoint.
- No remount and no second markup when the width changes, so ticks, entered text, open folds and the focus stay.

**Non-Goals:**

- Two groups on any other page. The page of a gathering, the overview of the settings, the form of a section, the choice of members to invite and forms with a deletion keep one group.
- Breadcrumbs (#598) and the skip link (#599).
- A change to texts, fields or the order of the document.

## Decisions

### Decisions of the issue

- Pages, groups, widths, thresholds, conditions and the gap of 2rem are as the specs of this change state them.
- The left edge of the content and the sidebar never move between a page with one group and a page with two. Only the page of a project reaches beyond the frame, and there the heading row and the footer end with the right group.
- On the page of a project the left group stays in view as long as it fits the window with 1rem above and below.
- The form of a gathering stays one card. "Projects" stays its first `fieldset`, only CSS places it on the right, and the requirement "Field of the projects" and its test stay as they are.
- The price is the order of the keyboard in that form. It is acceptable because the group on the right is whole, has its visible name as `legend` and can be filled before or after the data. The spec holds this limit for later changes.
- The step "Check the change" keeps one group.

### One component, placed by container queries

`client/src/components/TwoGroups.tsx` takes the two groups and the name of a pair of widths. The pairs are the two cards of 34rem and 20 to 26rem, the same pair inside one card, and the two lists of 44rem and 30rem. `client/src/index.css` defines the widths and the two thresholds as named values. The component also takes which group comes first in the document, because only the form of a gathering puts the right one first.

The room right of the sidebar, up to the edge of the window, becomes the named container `room` in `OrganizerFrame`. A custom variant per threshold in `index.css` queries it, as `edge-to-edge` does with the container `page`. The scroll bar does not count, and the width is in the text size of the page. In a window of 74rem the room is 58rem wide, which is 34 + 2 + 20 and two margins of 1rem. In a window of 108rem the block starts at 14rem and leaves a room of 78rem, which is 44 + 2 + 30 and two margins. The thresholds in `index.css` are the widths of the room, 58rem and 78rem. They hold only beside the sidebar. In the narrow form of the frame the room would be the whole window and pass 58rem although the window is narrower than 74rem, so there it is no container. No variant matches then, and the groups stand below each other. The form changes only a class of that element, so nothing remounts. The body of the page keeps the width of the frame inside the room, so the container `page` and every rule that follows it stay as they are.

Below the threshold the wrappers of both groups get `display: contents`. Their children then stand in the column of the parent as today, and an empty group or the hidden status region leaves no gap.

Rejected: the outer element of `OrganizerFrame` as the container. The sidebar has a fixed position. In browsers with the earlier rules of containment a query container holds its fixed descendants, so the sidebar would scroll away with the page.

Rejected: the hook `useWidthInRem`. It suits a layout whose markup changes. Here only the place changes, and CSS keeps the tree the same without extra code.

### CSS decides whether the right group has content

The component shows two groups only when the right one holds a section or a `fieldset`, which `:has()` finds. So neither the form nor the page of an invitation has to repeat the rules of `ProjectsField` and `TakeOffGathering`. The status region of the form does not count, because it is always in the document.

Rejected: a prop with the condition. It would copy the rule for offered projects into `GatheringForm`, and a difference between the two copies would leave the right half empty.

### Frame and narrow column follow the groups

`NarrowColumn` gives up its limit of 34rem while it holds two groups that stand side by side. The form and the page of an invitation stay in it, so their stacked form does not change. The title of the gathering and the status above the response keep the reading width. `PageBody` with `main` and footer gets 78rem with their margins while the page holds the pair of lists side by side. It starts at the left edge of the room and grows to the right, so sidebar and left edge stay. Frame and narrow column use the same variants, and no page reports anything to the frame.

Rejected: a wider block for the page of a project. The sidebar would move when an organizer opens it.

### Form of a gathering

The right group holds the status region and `ProjectsField`, the left one everything from "Title" to the alert below the buttons. The document keeps its order of status region, projects and data. Stacked, the notice after saving therefore stands at the top as today. Side by side it stands above "Projects", and "Title" keeps its place when it appears.

The right group breaks inside a long word, because the notice with the title of the gathering has only 20rem there.

The fields at the left are as wide as in the stacked form, which is 34rem less the padding and the edges of the card. The line is a decoration drawn in CSS in the middle of the gap.

### Band between sections on a narrow screen

`Section` pulls itself up by 0.5rem when it directly follows another section, so that the band between them is 0.5rem high. The wrappers end that neighbourhood on the page of an invitation and on the page of one member. The rule in `Section.tsx` therefore also covers the first section of the second group after a group that ends with a section. On the page of a project the groups are no such sections, and their distance stays 1rem.

### Left group that stays in view

The component measures the height of the left group with a `ResizeObserver` and stores it in a custom property, as `ActionBar` does for the scroll padding. A `top` computed from it in CSS is 1rem while the group fits and far negative otherwise, the way `--bar-room` works. So a change of the window height needs no listener. Only the pair of lists does this.

When the group grows too high while the page is scrolled, it returns to its place in the page. A press on a button in the group therefore notes where the button stands. If the group is too high in the next frame, the page scrolls by the distance the button moved, so a fold that was just opened stays where it was pressed. The measure is the button itself, because the group may not have stood 1rem below the top of the window before, for example beside a short line-up. When the group grows without a press, someone may be reading the line-up, and the page does not scroll.

### Distance inside the right group of a project

"Line-up" and "Asked" stand 2rem apart in the right group, because neither is a card and the distance alone separates them. Stacked they keep 1rem.

### No change to inner lists

`GatheringList` and the names without sections query the container `page`. Side by side the page is wide and the left group measures exactly the 44rem that columns need, so both show the right form. The groups of the line-up measure themselves and get 30rem, more than the 29.5rem they need for two columns.

### Architecture documentation

- Section 8, "User interface": the row about the width of a page adds that a page with two groups may use the room beside the narrow column and that one shared component places them, and that only the page of a project reaches beyond the wide frame. The row about `useWidthInRem` says that a layout whose markup stays the same uses a container query, and that the hook serves a layout whose markup changes.
- Section 12: the entry "Narrow column" names the second group that may stand beside it.

No decision needs a record. All of them concern the layout of the client, which "User interface" in section 8 holds, and none changes an existing record.

## Risks / Trade-offs

- [In the form of a gathering the focus starts at the right and then moves to the left] → Only the whole group moves, no field alone, and no `tabindex` above 0 exists. The spec states the limit.
- [No one has tested that form with a screen magnifier. At fourfold magnification "Projects" is out of view from "Title"] → The pull request names the test as open.
- [Opening a fold in the left group of a project can make it too high for the window. It then moves back to its place in the page] → Accepted, because its end could not be reached otherwise. The page scrolls along, so the pressed fold keeps its place in the window.
- [Closing that fold lets the group fit again. It then stands 1rem below the top of the window at once, and the pressed fold moves with it if the page was scrolled further] → Accepted. The group stays in view from then on, so no scrolling of the page could hold the fold at its place.
- [A browser without `:has()` or container queries] → It shows one column. The client relies on both already.
