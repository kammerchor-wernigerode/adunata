## Context

`client/src/app/PageFrame.tsx` draws header, main area and footer for the frame `organizer` or `narrow`. Both frames share `PageHeader.tsx`, which shows `OrganizerNavigation` and `AccountMenu` with a session and the language select without one. `RootLayout.tsx` focuses the main heading after a change of the path. `client/src/components/ui/` holds `dropdown-menu`, but neither `sheet` nor `sidebar`. `Staffing.tsx`, `OverviewFilters.tsx` and `SectionFilters.tsx` compare `useWidthInRem` with 48.

The change `give-organizer-area-one-frame` built these frames and is not archived. Its deltas for `user-interface` and `projects` are newer than `openspec/specs/`, and this change modifies some of them. It has to be archived first. Until then `openspec validate` notes that archiving would not find "Width of an area".

Layout, texts and states of the frame are as the specs of this change state them.

## Goals / Non-Goals

**Goals:**

- A navigation that carries more destinations without a new layout.
- One list of destinations and one account menu for both forms, with no page that knows where they stand.
- No jump between two pages and no lost focus when the form changes.

**Non-Goals:**

- Breadcrumbs with their row above the heading (#598), the skip link (#599), two groups side by side (#600) and the content of the page for an unknown address (#602).
- Groups of destinations. The change that brings further destinations decides about the first group.
- A sticky header in the narrow form and a sidebar that folds.

## Decisions

### Decisions of the issue

- The wide form starts at 62rem, measured without the scroll bar. The sidebar is 16rem wide, the block at most 80rem.
- The destinations stay "Gatherings", "Members" and "Settings", and the pages of projects stay under "Gatherings".
- The look of the destinations, the behavior of the dialog, the account menu in a low window, the limit of 44rem and the link on pages outside the organizer area are as the specs of this change state them.
- The components come from shadcn, and the frame of the app stays in `client/src/app/`.

### One measured width picks the form

The organizer frame measures its outer element with `useWidthInRem` and renders either the sidebar or the header of the narrow form. The hook measures before the first paint and follows the text size, as section 8 of the architecture documentation asks. The limit of 62 stands once, in `client/src/app/`. The grid of the block takes its columns from the same value, so layout and navigation cannot disagree. The main area keeps its place in the tree in both forms, so a form in use keeps its state and its focus. The area fills the window, so the specs name widths of the window in their scenarios. The room decides.

The container `page` stays around the main area. All rules below it, such as `edge-to-edge`, then follow the room beside the sidebar without a change.

Rejected: both forms in the page with one hidden through a container query. Every test and every script would find two navigations and two account menus. Also rejected: a media query, because `rem` there ignores the text size of the page.

### Parts of the frame

`PageFrame` stays the entry for the layout routes, `RouteError` and `NotFound`. For the kind `organizer` it draws the block with sidebar or header, for `narrow` the header with name, link and language select. `client/src/app/destinations.ts` holds the list with text, route and current paths. A path counts for a destination when it equals one of its paths or continues it after a slash. `OrganizerNavigation` renders the list. Sidebar and dialog both render `OrganizerNavigation` and `AccountMenu`.

The sign-out moves from `AccountMenu` into a hook that the organizer frame calls. Its failure and its running request then survive a change of the form, and the id of the trigger stays the same in both forms, so `useSubmission` finds it. The header of the narrow form shows the failure while the dialog is closed.

The sidebar has a fixed position in its column of the grid. With a sticky one the browser scrolls the page whenever the trigger of the account menu gets the focus on a page with an action bar, because the scroll padding for that bar covers the trigger.

The name of the ensemble starts 1rem below the edge of the window in the wide form, and so does the main heading. #598 puts its row above the heading.

### Outline of a destination

A destination runs from edge to edge of the sidebar or of the dialog, as its surface and its bar show. An outline around it would leave the sidebar. The outline therefore lies inside, as at a control that spans its card.

Rejected: a padding of the list that makes room for an outline outside. The bar and the selected surface would no longer reach the edge.

### Components of shadcn

The command line tool adds `sheet` and `sidebar`. `sidebar` as generated brings a provider with a cookie, the shortcut Ctrl+B, its own limit for phones, a rail, a skeleton and tooltips. All of them serve a sidebar that folds. The file therefore keeps only the parts of a sidebar that is always open: `Sidebar`, `SidebarHeader`, `SidebarContent`, `SidebarFooter`, `SidebarMenu`, `SidebarMenuItem` and `SidebarMenuButton`. `use-mobile` and `skeleton` do not come along. The components use the existing colour roles instead of the `--sidebar-*` tokens. The generated comments go, because code holds none.

`sheet` gets the surface, the edge and the backdrop of the specs in place of shadow and blur. The rule in `index.css` that dims the room of the scroll bar covers `sheet-overlay` too.

Rejected: the generated `sidebar` with its provider and `collapsible="none"`. The shortcut and the cookie would stay active without any effect that a person sees.

### Closing the dialog

Radix releases focus trap and lock as soon as `open` turns false, while the exit animation still runs. The dialog therefore stays open while it slides out. No press reaches it or anything in it then, also not the open account menu, to which Radix gives pointer events of its own. The focus stays in the dialog meanwhile, so the dialog also stops every click in it, as Enter and a screen reader send one. A state `leaving` sets the animation of content and overlay. Once the promises of `getAnimations()` settle, `open` turns false and the dialog goes without a second animation. With reduced motion there is no animation, so it goes at once.

The frame subscribes to `onBeforeNavigate` of the router while the dialog is open. It also subscribes to `onResolved`, because a dialog that was opened again while the chosen page loads has missed the first event. A step back at that moment leads to the address that the router still counts as shown, so neither event reports a change. The frame therefore also listens to the steps of the history. An event without a changed address does not close the dialog, because the router also sends it when "Try again" loads the page again. A choice of the page already shown sends the same event, so the content of the dialog closes it on a click on a link that the router handled. The event covers destinations, own entry, back and forward. Its `pathChanged` decides about the focus. Without a changed path the focus returns to "Menu". With one, `onCloseAutoFocus` prevents that.

`RootLayout` must not move the focus while the dialog is there, because the trap would take it back. The step "focus the arrival" becomes one function. `RootLayout` calls it when no dialog "Menu" is in the page. Otherwise the dialog calls it when it is gone and the new path has already resolved. Whichever comes last moves the focus.

`LocalizationProvider` keeps the previous catalog while the next one loads. Without that the whole client leaves the page for a moment, and with it the open dialog and the focus. Both controls for the language show the chosen one at once, so a person can take the choice back before its texts have loaded.

Rejected: closing in the click handler of each link. It misses the browser's back button and would teach each entry about the dialog.

### Change of the form

When the width reaches 62rem, the header of the narrow form and its dialog leave the page at once, without sliding out, because their place in the layout is gone. If the dialog was open or "Menu" had the focus, the focus goes to the current destination. In the other direction the sidebar notes before its removal whether it holds the focus, for example in the cleanup of a layout effect, which runs before React removes the element. The focus then goes to "Menu". An open account menu counts as part of its sidebar or dialog.

### Account menu in a low window

The menu keeps its portal inside its own container, opens with `side="top"` and takes its height from the available height that Radix computes. When the trigger has less than 8rem of room above it, a negative `sideOffset` moves the lower edge of the menu to 0.5rem above the edge of the window, with `avoidCollisions={false}` and `collisionPadding` of 0.5rem. Radix then computes the full height. The trigger scrolls into view before the menu opens. Radix chooses the entry under the pointer when a press is released that began outside the menu. A menu over its trigger would so choose an entry with the click that opens it, so the menu ignores a release whose press did not begin in it. On a touch screen no release reaches the menu, but the browser sends the click of the tap to the entry now under the finger. The menu ignores that click too. A click without a pointer, as a key or a screen reader sends it, still chooses. A scroll of the sidebar or the dialog under the open menu computes the offset again, and the offset never lets the menu cross the lower edge of the window. If the end-to-end test shows that Radix clips the menu, a fixed position through the style of the content is the fallback.

### Blocks at 44rem

At 62rem the frame leaves exactly 44rem to a card. A container on the card itself measures inside its edges and gets 2 px less.

- `Staffing` measures its `Section` with `useWidthInRem`, which counts the edges. Its columns and the size of its boxes follow that value instead of a container query.
- `OverviewFilters` and `SectionFilters` stand in no card and only change their limit.
- The lists of members, of sections and of invitations have `@container/list` on their card. It moves to an element around the card, or these lists would stay stacked between 992 px and 993 px. The band of 0.5rem between two sections on a phone has to survive the new element.

The limit equals `--container-columns`. The three components share one constant.

### Pages outside the organizer area

The header of the narrow frame shows the language select always and the link once `useOrganizer` returns an organizer. An error page that starts in the narrow frame and finds a session later shows the link then.

Requirements of other capabilities speak of an entry "in the header", for example "Gatherings" in `projects` and `member-roster`. Their behavior does not change. "Navigation of the organizer area" says once that they mean the destination in the sidebar or in the dialog, so those requirements stay as they are. "Navigation entry on pages of a project" stays true word for word.

### Texts

|Key|English|German|
|-|-|-|
|`nav-menu`|Menu|Menü|
|`nav-close`|Close|Schließen|
|`nav-to-gatherings`|To the gatherings|Zu den Treffen|

### Tests

End-to-end tests measure place, form, focus, lock and menu, because jsdom has no layout. They serve the API through routes as `client/e2e/frame.e2e.ts` does. That file shows the scroll bar, which takes room from a window of 1280 px, so its checks of the full 62rem move to 1920 px. A test of the closing dialog turns motion on for itself.

In jsdom every element has no width, so integration tests see the narrow form. Tests that use the navigation call the helper in `client/src/testing/wideContainers.ts` or open the dialog.

### Documentation

No decision needs a record. Each has a home in arc42, and none changes an existing record.

|Section|Change|
|-|-|
|5, white box client|`app` holds sidebar, header, dialog and the list of destinations.|
|8, localization|The choice of language stands in the account menu in the organizer area and in the header on every other page.|
|8, rules of the client|The rule on the width of an area names the sidebar beside the frame. A new row says that the width of the room the area stands in picks one of two forms of the navigation and that both read one list, with the reason. The rule on the name of the ensemble stays.|
|12|"Wide frame" no longer covers the header. "Destination" and "Sidebar" are new.|

## Risks / Trade-offs

- [On a phone the three destinations are hidden behind a button, where they are visible today] → Decided in the issue. The form carries more destinations without a rebuild and takes the least height with enlarged text.
- [The header of the narrow form scrolls out of view on a long page] → Kept as today, because some pages already have a bar that sticks to the bottom.
- [Many tests look for a link of the navigation] → One task adapts them. A test that only needs another page keeps its purpose.
- [The dialog depends on the order in which Radix releases trap, lock and focus] → The end-to-end tests cover a fast and a slow answer, motion on and reduced motion.
- [Screen readers, real devices, Firefox and Safari stay unchecked] → The pull request names them as open.
