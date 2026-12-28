## Context

`client/src/app/RootLayout.tsx` draws header, main area and footer for every route and takes their width from `usePageWidth`, which reads `staticData.width` of the deepest route. `Section`, `ActionBar`, `LegalFooter`, `YearBox`, `MoreGatherings` and `PastGatherings` read the same hook. `_organizer/route.tsx` guards the organizer pages in `beforeLoad` and has no component. `RouteError` places its heading by the session.

The issue settles widths, columns per route, frames per session and the rule for low windows. The design below records how the client gets there.

## Goals / Non-Goals

**Goals:**

- One frame for the organizer area that no page chooses and that never moves between its pages.
- One place each for the frames, for the narrow column and for the breakpoints of a section.

**Non-Goals:**

- Sidebar, menu of narrow windows and place of the account menu (#406).
- Breadcrumbs and the row reserved for them (#598), skip link (#599), two groups side by side (#600) and the content of the page for an unknown address (#602).
- A different header. Navigation, account and choice of language keep their looks and their conditions, also on personal links with a session.

## Decisions

### Decisions of the issue

- The wide frame measures at most 64rem with a margin of 1rem, so its content is 62rem wide. The narrow column has at most 34rem of content. The narrow frame measures 34rem with its margins, as today.
- The heading row uses the whole frame on every page, so a page action stays at the right edge of the frame. Everything below it follows the column of the page.
- The routes of each column, the frame per session, the empty first load, the reserved scroll bar and the limit of 30rem are as the issue states them.

### Two layout routes and one frame component

`client/src/app/PageFrame.tsx` draws header, main area and footer for a `kind`, either `organizer` or `narrow`, and passes the kind down in a React context. `_organizer/route.tsx` gets a component that puts its `Outlet` into the organizer frame. A new layout route `client/src/routes/_public/route.tsx` does so with the narrow frame, and the folders `invitation`, `project` and `sign-in` move below it. The underscore keeps the addresses. The header becomes a component of its own in `client/src/app/`.

`RootLayout` keeps its `Outlet` and the focus after a route change. It finds the main area with `document.querySelector('main')`, as `LoadFailed` does, because the main area now belongs to the frame.

`beforeLoad` of `_organizer` waits for the session, so its component and the frame appear only once the session is known. The match stays mounted between two organizer pages, so the frame stays while the next page loads. Both need no further code.

Rejected: a `route.tsx` in each of the three folders. It moves nothing, but states the frame three times. Also rejected: a frame that `RootLayout` picks from the path, because the route tree already knows the area.

### Error page and unknown address

`RouteError` reads the context of the frame. In the organizer frame the heading stands above a section in the narrow column, in the narrow frame inside the section. Without a frame around it, which happens when `beforeLoad` of `_organizer` fails, it picks the frame by `useOrganizer`. The first request for a session that fails leads to the narrow frame. The error page keeps the frame it started with, because its header asks for the session once more and an answer would otherwise move the heading. When a later check of a session fails, the cached session still counts, so the organizer frame and its navigation stay. The query for the session therefore fails on every status other than 200 and 401, because an answer with status 500 would replace the cached session. "Try again" checks the session before it loads anything else. When that check fails outside the narrow frame, the error page stays as it is, because loading the route again would remove header, main area and footer and build them anew, with a focus or an open menu in them lost. A page in the narrow frame needs no session, so it loads again either way. The check there also shows a session that ended while the server was down. The query takes no abort signal. TanStack Query would otherwise cancel a check when the header unmounts and hand `beforeLoad` the old session.

An unknown address lies below no layout route, and today `RootLayout` gives it the header. A small `defaultNotFoundComponent` keeps the text "Not Found" and picks the frame by `useOrganizer`: nothing while the session is unknown, the organizer frame with a session and the narrow frame without one. `useOrganizer` counts the session as unknown only before its first answer. A header that mounts after a failed request asks once more, and a session that turned unknown again would take the frame away and repeat the request without end. #602 replaces the content.

### Narrow column as a component

`client/src/components/NarrowColumn.tsx` is a flex column with the gap of the main area, `max-w-reading` and the attribute `data-column="narrow"`. A page renders its `PageTitle` first and puts the rest into `NarrowColumn`. A page of the whole frame uses no component, because the whole frame is what the main area offers. The main area of the narrow frame carries the same attribute.

Alerts get the reading width in `client/src/components/ui/alert.tsx`, and one base rule in `index.css` gives it to every region with `role="alert"`. So no page has to wrap a message. Running text on pages of the whole frame gets `max-w-reading` where it lacks it, for example the consequence in `DeleteProject.tsx` and the explanation in `Staffing.tsx`.

### One variant for sections from edge to edge

`index.css` defines a custom variant `edge-to-edge`. It applies in the container `page` below `--container-reading`, and below `--container-columns` for elements outside `[data-column=narrow]`:

```css
@custom-variant edge-to-edge {
  @container page (width < theme(--container-reading)) { @slot; }
  @container page (width < theme(--container-columns)) {
    &:where(:not([data-column='narrow'] *)) { @slot; }
  }
}
```

`Section`, `ActionBar` and the triggers of the folds use this variant in place of the two class maps, so they need neither hook nor context. The Tailwind version of the client compiles this form, also for the class that looks at the preceding sibling. The classes of the triggers move to `client/src/components/foldTrigger.ts`. `usePageWidth.ts` and its test go, because two maps that could drift apart no longer exist.

Rejected: a React context for the column. It would keep one class map per width.

The container `page` stays around the main area inside the frame. It measures the room of the frame, so #406 can put a sidebar beside it. The named width `--container-listing` becomes `--container-frame`.

### Room of the scroll bar

`html` gets `scrollbar-gutter: stable`. The dialogs of Radix lock the page with `react-remove-scroll`, which adds a right margin to `body` as wide as the scroll bar. With a reserved room that margin moves the page a second time. A rule for `body[data-scroll-locked]`, more specific than the one of the library and with `!important`, sets it to 0 inside `@supports (scrollbar-gutter: stable)`. The overlay of a dialog does not cover the reserved room, so `html` takes the dimmed page colour while an overlay is there.

At 320 px the reserved room leaves 305 px to the page. The name in the header therefore asks for less width before the language select wraps, so both still share a row.

Rejected: `overflow-y: scroll` on `html`. The lock of a dialog sets `overflow` on `body`, which then no longer reaches the window.

### Bar in a low window

`rem` in a media query follows the setting of the browser and not the text size of the page. The bar therefore sticks through a computed offset, `bottom: min(0px, (100vh - 30rem + 0.5px) * 1000)`. Below 30rem the offset is far below the window, so the bar stays at its natural place. The scroll padding that `ActionBar` sets takes the same condition, `clamp(0px, (100vh - 30rem + 0.5px) * 1000, <height of the bar>)`. The limit gets a name in `index.css`. Measured in Chromium, the bar sticks at 480 px and at 844 px and does not at 470 px or at 844 px with text at 200 %. The existing limit of 14rem card width stays.

Rejected: a second hook that measures the window in JavaScript, because CSS answers it.

### Tests

An end-to-end file `client/e2e/frame.e2e.ts` measures left edge and heading. It starts Chromium without `--hide-scrollbars` and with `--disable-features=OverlayScrollbar`, so the scroll bar shows and takes room on Linux and on macOS. All other end-to-end files start with the second flag too, because the reserved room exists on Linux even while the scroll bar is hidden. A test of a breakpoint therefore measures the page and not the window. Integration tests cover the frame per session, the empty first load, the unknown address and the error page, because they need held or failing requests.

### Documentation

No decision needs a record. Each has a home in arc42, and none changes an existing record.

|Section|Change|
|-|-|
|5, white box client|`routes` names the two layout routes, `app` the frames, and `hooks` no longer names the width of the page.|
|8, rules of the client|The row on two named widths says that the area decides the width and that forms, running text and messages keep to a narrow column, with the reason.|
|10|The links to the tests of the response page follow the moved folder.|
|12|"Reading width" and "Listing width" give way to entries for the wide frame, the narrow frame, the narrow column and the reading width as the limit of running text.|

## Risks / Trade-offs

- [The header may wrap differently at 390 px, because the current entry is heavier, and then move the heading] → The end-to-end test opens pages of all three entries at 390 px. If it fails, the entries reserve the width of the heavier weight without a change to their look.
- [An open dialog moves the page when the library of the scroll lock changes its margin] → The end-to-end test opens a dialog with a scroll bar that takes room and fails without the rule.
- [A form in the narrow column grows from 32rem to 34rem] → Wanted by the issue. The checks with text at 200 % cover it.
- [`.claude/agents/reviewer-ui.md` names a file below `client/src/routes/project/` in an example] → The path is protected and only an illustration, so it stays.
- [Screen readers, screen magnifiers, real devices, Firefox, Safari and the contrast themes of Windows stay unchecked] → The pull request names them as open.
