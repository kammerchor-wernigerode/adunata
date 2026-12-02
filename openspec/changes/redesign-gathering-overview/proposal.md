# Proposal

## Why

An organizer opens the page of a gathering to learn who comes, who stays for which days and who still needs a bed or a seat. Today the page opens with a row of equally weighted numbers, filters only by status, has no search and grows to several screens on a phone with 14 invitations. Day labels of a long gathering are hard to read, and the status label and the resend button overflow at 200 % text. The redesign gives the page the structure of the redesign prototype, as the second page after the response page.

## What Changes

- The head of the page shows the place in italics, the title with the action to edit and the day strip, on the page colour. The deadline line, the description and the line of a cancelled gathering stay. A past gathering gets a line of its own.
- The totals become a summary: a heading such as "9 von 14 haben geantwortet", a tally bar, the count per status, the remind button, the number of failed mails and one sentence each about beds and cars. Beds name people and beds. A sentence about missing beds is a link-styled button that sets the filter "Braucht Betten".
- A new shared search field with a magnifier and a shortcut hint finds members by name. `⌘ K` on macOS and `Strg K` elsewhere focus it.
- The status chips stay a radio group. New chips for beds and cars switch on and off on their own. On a narrow page they sit in a disclosure "Weitere Filter" with the number of active filters. On a wide page they stand open.
- The list sorts by name or arrival and groups by status under `h2` headings. A count names how many rows show and which filters and search apply.
- The table becomes a list of rows with name, status, presence bar and details. A stacked row shows name and status on its first line. Day labels stand above each group. A failed mail or a revoked link is a notice with the sign of a warning in the row with the resend button below it when space runs out.
- A list that search or filters leave empty names the cause and offers to reset both. A gathering without invitations has a state of its own that offers both ways to invite.
- Failures of resend, remind, invite and cancel become error alerts.
- **BREAKING** for the spec only: the overview has no table and no actions column any more. "Actions column of the overview" is removed and replaced.
- Everything the page does today stays: CSV download with its notice, inviting all or chosen members, cancelling with its confirmation, the remind dialog, the comment and the notice of a period outside the days.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: adds the tally bar, the search field and the three rules that waited for this page: the empty list after filter or search, the first line of a stacked row, and no avatars or rows of equal number cards.
- `responses`: rewrites the overview requirements for the new layout, removes the actions column and adds search, filters, view, count, groups, the empty gathering, the row notice and the failures as alerts.

## Impact

- Client only: `client/src/routes/_organizer/gatherings/$gatheringId/` with its `-components/`, two new shared components in `client/src/components/`, and the integration tests next to the route.
- Catalogue texts in `server/locales/de.ftl` and `server/locales/en.ftl`. No change to the API, the server logic or the CSV file.
- `docs/arc42/08-cross-cutting-concepts.md` needs no change, see design.
