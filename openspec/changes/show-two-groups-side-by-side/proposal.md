# Proposal

## Why

On a wide screen a page of the organizer area uses a narrow part of the window. The form of a gathering shows its projects above its data and the page of a project shows its gatherings above its line-up, each in one long column. An organizer scrolls between two groups that belong together while the room beside them stays empty.

## What Changes

- The form of a gathering shows its data at the left and the field "Projects" at the right from a window of 74rem. It stays one card with a line between the groups.
- The page of one invitation shows the response at the left and the sections "Personal link" and "This gathering" at the right from 74rem.
- The page of one member in a project shows the gatherings or declines at the left and the sections "Link to the project" and "Line-up" at the right from 74rem.
- The page of a project shows its gatherings at the left and the line-up and the asked members at the right from 108rem. It reaches beyond the frame on the right, and its gatherings stay in view while the page scrolls.
- In a narrower window, or without content for the right group, each page looks as it does today.
- The form of a gathering keeps "Projects" first in the document, so in a wide window the focus starts at the right. The spec states how long that order holds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: Pages with two groups, their widths and the order of their focus. The requirements about the width of an area and the columns of the organizer area name them as an exception.
- `gatherings`: The form of a gathering in two groups, its notice after saving and the limit of its focus order.
- `projects`: The page of a project and the page of one member in two groups.
- `responses`: The page of one invitation in two groups.

## Impact

- Client: one new layout component in `client/src/components/`, `NarrowColumn.tsx`, `Section.tsx`, `client/src/index.css`, `client/src/app/OrganizerFrame.tsx` and `PageBody.tsx`, `GatheringForm.tsx` and the three pages.
- End-to-end tests of the frame, and new ones for two groups.
- `docs/arc42/` sections 8 and 12.
- No change to API, data, texts or mails, and no new dependency.
