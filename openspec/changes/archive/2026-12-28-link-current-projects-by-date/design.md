# Design

## Context

See proposal.md for the motivation. `ByDate.tsx` in `client/src/routes/_organizer/gatherings/-components/` renders the sections "Upcoming" and "Past" through `GatheringSection`. `ByProject.tsx` renders "Current projects" with `ProjectGroup.tsx`, which writes the link and the span of a project in a heading. Both get the same response of `GET /api/gatherings`. Its `projects` stand in the order of current projects already, each with `past`, `firstDay` and `lastDay`.

The page of the settings (`client/src/routes/_organizer/settings/index.tsx`) already has a row with a link and a muted text next to it, stacked in a narrow container and in two columns from `@columns/page` on.

## Goals / Non-Goals

**Goals:**

- One way to a current project from the list by date, built from parts the page already has.

**Non-Goals:**

- No change to the list by project, to the choice "Order" or to the actions in the head of the page.
- No past projects by date and no page that lists projects.
- No other part of the reworked navigation, such as a sidebar or breadcrumbs.

## Decisions

### The issue settles what the section shows

- "Current projects" is the first section in both orders.
- By project, the list stays as it is, also with "None yet.", in German "Noch keine.", when no project is current.
- By date, each current project is one row with link and span. A project without a gathering shows "No gatherings yet", in German "Noch keine Treffen", in place of the span.
- By date, the section is left out without a current project, because it would be an empty extra there.
- Past projects stay under the order by project alone, and "Create project", in German "Projekt anlegen", stays beside "Create gathering", in German "Treffen anlegen".

### Rows in a list on one card, not headings

The section holds one `Section` without padding with a `ul`, like the card of "Upcoming". Each project is an `li` with a link in the sans serif, as "Links" of `user-interface` asks, and the span in small muted text. Reusing `ProjectGroup` without its gatherings was the alternative. It would add a heading for each project without content below it and would stack loose heads instead of rows.

### The row follows the row of the settings

The row takes the classes of the row in the settings. It wraps in a narrow container, so a short name keeps its span beside it and a long name pushes it below. From `@columns/page` on it is a grid with a first column of 18rem. That number becomes a named width in `client/src/index.css`, because "Widths inside a page" of `user-interface` allows numbers for widths only there. The side padding stays 1rem at every width, so the names line up with the rows of "Upcoming".

### Order as the server sends it

`ByDate` filters `list.projects` by `past` and keeps the order, as `projectSections` does. So projects without a gathering stand first, as "Order of current and past projects" of `projects` says. `projectSections` itself also groups the gatherings, which the list by date does not need.

### One place writes the span

`ProjectGroup` and the new row write the same span or "No gatherings yet". The expression moves out of `ProjectGroup` into one function in the same folder that both use, so the two orders cannot drift apart.

### Architecture documentation

No section of `docs/arc42/` changes, because the change adds no building block, no data flow and no concept. No decision here needs a record, because each concerns the look or the inner build of one page and none is about the architecture or changes an existing record.

## Risks / Trade-offs

- [Many current projects push "Upcoming" down] → Each project takes one short row without its gatherings. Past projects stay out.
- [Tab now reaches the links of the projects before the first gathering] → This follows the order on the page. The requirement on the arrow keys only asks for the next control after the choice, so its test changes its target and not its rule.
