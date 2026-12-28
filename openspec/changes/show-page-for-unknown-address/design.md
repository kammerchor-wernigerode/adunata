## Context

`client/src/app/NotFound.tsx` is the `defaultNotFoundComponent` of the router. It shows "Not Found" in the frame that already surrounds it, or else picks the frame by `useOrganizer` and shows nothing while the session is unknown. `RouteError.tsx` shows how a heading follows the frame.

The router runs in its default mode `fuzzy`. An address whose start matches a layout route with a parameter then runs that route. `/gatherings/5/no-such-page` therefore loads gathering 5 and leaves for the gathering list when it does not exist. Without a session it leads to the sign-in page. Every other unknown address reaches the root and has no frame around it.

`OrganizerNavigation` finds the current destination by the start of the path alone, so "Gatherings" is current on `/gatherings/5/no-such-page` and on `/projects`, which no page has. `useBreadcrumbs` already asks `getMatchedRoutes` of the router whether a page has the address. `RootLayout` moves the focus to the main heading after a change of the page and leaves it alone on the first load.

The changes `give-organizer-area-one-frame`, `move-navigation-into-sidebar` and `show-breadcrumbs-below-first-level` are merged and not archived. This change modifies "Frame by session", "Navigation of the organizer area" and "Look and motion of the dialog 'Menu'" as `move-navigation-into-sidebar` leaves them, so it has to be archived after these changes. Until then `openspec validate` notes that archiving would not find them.

## Goals / Non-Goals

**Goals:**

- Every unknown address takes one path through the client and shows one page.

**Non-Goals:**

- An address that a page has but whose record does not exist, such as `/gatherings/999` or `/gatherings/abc`. The page of that address decides, as today.
- The status of the HTTP answer. The server serves the client for every address, as today.
- Any change to the skip link. The frame of the organizer area brings it along, so the page has it with a session and needs no code of its own.

## Decisions

### Decisions of the issue

The texts, the links, the frame by session, the place of the heading, the missing current destination, the focus on the heading and the widths and colour schemes to check are as the issue and the specs of this change state them.

### The router shows an unknown address at the root

`createAppRouter` sets `notFoundMode: 'root'`. The router then renders `NotFound` for every unknown address directly below the root and runs no guard and no loader of a route that the address starts like. `NotFound` always picks the frame by the session, and its branch for a surrounding frame goes away. No route throws `notFound()`, so nothing else depends on the mode.

A person without a session who opens `/gatherings/5/no-such-page` now sees this page with the link to the sign-in page instead of the sign-in page itself. The issue asks for that, and it reveals nothing, because the answer does not depend on the gathering.

Rejected: keeping `fuzzy` and handling the surrounding frame in `NotFound`. The guard of the organizer area would still redirect a person without a session, and a request for a gathering would decide which page shows.

### Content of the page

`NotFound` uses `PageTitle`, `Section` and `NarrowColumn` as `RouteError` does. In the frame of the organizer area the heading stands above a section in the narrow column, in the narrow frame inside the section. The text stands 0.5rem below the heading inside a section and at the top of the section otherwise. The link follows 1rem below the text as a normal text link of the router. The kind of the frame also decides the link, so frame and link never disagree. The link matches only its exact address. Otherwise the link of the router would mark itself with `aria-current` on `/gatherings/5/no-such-page` and `/sign-in/no-such-page`, although it leads elsewhere. When the session does not load, `useOrganizer` returns `null`, and the page is the one without a session.

|Key|English|German|
|-|-|-|
|`not-found-title`|This page does not exist|Diese Seite gibt es nicht|
|`not-found-text`|Check the address.|Prüfe die Adresse.|
|`not-found-to-sign-in`|To the sign-in|Zur Anmeldung|

The link to the gatherings uses the existing text `nav-to-gatherings`.

### Focus on every opening

Most people reach an unknown address through the address bar or a broken link, so it is the first page that the browser loads. The issue asks for the focus on the heading after the page opens and names no exception. `NotFound` therefore calls `focusArrival` when its frame appears, which is after the session is known, and again if a later answer for the session changes the frame, because the heading is then a new element. `RootLayout` keeps its rule for all other pages and still moves the focus between two unknown addresses. The heading stands behind the skip link and the navigation, so the first Tab reaches the link of the page. Shift+Tab leads back to the navigation and the skip link.

Rejected: letting `RootLayout` focus the first page too. That would change every page.

### Unknown addresses have no current destination

The navigation and the breadcrumbs share one lookup of the route that has the opened address. It returns nothing when `getMatchedRoutes` finds no route or leaves a rest in the parameter `**`. `OrganizerNavigation` marks a destination only when the lookup finds a route. The link of the router marks itself with `aria-current` on every address below its own, so the links of the destinations match only their exact address and leave the rest to the lookup. The focus after a change between the two forms of the organizer area already falls back to the first destination.

### Documentation

No decision needs a record. The page for an unknown address is a rule for the client, which section 8 holds, and none changes an existing record.

|Section|Change|
|-|-|
|8, rules of the client|The row about title and focus says that the page for an unknown address also takes the focus on the first load, with the reason. A new row says that every unknown address shows one page at the root, whose frame follows the session, and that no guard and no loader runs for it, with the reason.|

Section 5 already names the page as part of `app`.

## Risks / Trade-offs

- [The browser may draw the focus outline around the heading on the first load] → It looks the same as after a change of the page with the keyboard. "Focus indicator" stays as it is.
- [The frame of the organizer area mounts anew when an organizer goes from a page to an unknown address] → No link of the client leads there, and the frame has the same place and size.
- [The frame mounts anew on the way to and from an unknown address, so the dialog "Menu" goes without sliding out when the next page shows before the animation ends] → Accepted. The focus still goes to the main heading of the next page, and the page scrolls again. One frame for both would have to stand above the routes, which is more than a short animation is worth. "Look and motion of the dialog 'Menu'" names the exception.
- [Screen readers, real devices, Firefox and Safari stay unchecked] → The pull request names them as open.
