## Why

A page of the organizer area has one of two widths, and header and footer follow the page. The whole frame jumps when an organizer moves between a list and a form, so heading and left edge stand at a different place on every second page.

## What Changes

- The area decides the width. Every page of the organizer area stands in one wide frame of at most 64rem, and header, heading row, content and footer share its left edge.
- Forms, running text and messages stand in a narrow column of at most 34rem at the left edge of the frame. Nine pages with lists use the whole frame.
- Pages without sign-in keep the narrow frame in the middle of the window, also for a signed-in organizer.
- The main heading follows the frame. The error page of a personal link therefore carries it inside its section, also with a session.
- A page of the organizer area shows no frame until the session is known. The frame stays while the next page loads, and the room of the scroll bar is always reserved.
- A sticky action bar stops sticking in a window lower than 30rem.
- Layout routes and shared layout components hold the frames and the column. `usePageWidth` and the `width` in the `staticData` of the routes go.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: The area decides the width, with two columns in the organizer area, a frame that depends on the session, a steady left edge and heading, a reserved scroll bar and an action bar that does not stick in a low window.
- `projects`: The pages of a project name the whole frame, the narrow column or the narrow frame instead of a page width. The bar of "Edit line-up" does not stick in a low window.
- `instance-settings`: The page "Settings" uses the whole frame and its forms the narrow column.
- `ensemble-sections`: The list uses the whole frame and the form the narrow column. The bar of the form does not stick in a low window.
- `responses`: The page "Line-up at this gathering" uses the whole frame.

## Impact

- Client only: `client/src/app/`, `client/src/routes/`, `client/src/components/`, `client/src/hooks/usePageWidth.ts`, `client/src/router.ts` and `client/src/index.css`. The folders `invitation`, `project` and `sign-in` move below a new layout route. No address changes.
- Integration tests of the layout and new end-to-end tests.
- `docs/arc42/` sections 5, 8, 10 and 12.
- `dev/comments-baseline.json`, because files with comments move and one goes. A person therefore merges the pull request.
- No change to server, API, data, mails or texts, and no new dependency.
