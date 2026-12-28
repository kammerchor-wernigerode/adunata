## Why

A page below the first level of the organizer area offers no way back up. An organizer who edits a gathering or a setting reaches the level above only through the navigation or the back button of the browser, and in a narrow window the navigation sits behind a button.

## What Changes

- Every page of the second and third level of the organizer area shows breadcrumbs above its main heading. They start with the destination of the navigation and follow the fixed order of the pages, never the path a person clicked.
- Every step before the last is a link. The last step is the current page as plain text.
- A page narrower than 34rem shows only the level above, as a link with an arrow to the left.
- Every page of the organizer area reserves a row of at least 2.75rem above the main heading. It stays empty on the three pages of the first level.
- While a page loads or fails to load, the breadcrumbs show only links to the pages above whose names are known.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: New requirements describe the breadcrumbs, their steps on each page, their narrow form, their look and their state while a page loads or fails. "Steady frame between pages" gains the row above the main heading. "Landmarks and order of the focus" gains the navigation "Parent pages", in German "Übergeordnete Seiten".

## Impact

- `client/src/app/`: the frame of the organizer area and the page for an error of a route
- `client/src/routes/_organizer/`: each of the 22 routes below the first level states its steps
- `client/src/components/ui/`: the shadcn component `breadcrumb`, without a new dependency
- `server/locales/`: three new texts per language
- `docs/arc42/`: sections 5, 8 and 12
- No change to the API, the database or the settings
