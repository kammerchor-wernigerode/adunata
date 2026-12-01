# Proposal

## Why

Adunata has no written rules for how a page or a mail looks. The architecture documentation holds nine rules for accessibility, and the rest lives in the classes of each page. Pages therefore differ in width, weight and spacing, the reviewer for visual design can only compare a page with its neighbours, and mails are bare paragraphs without a document language or a dark colour scheme.

A redesign of every page and mail is planned as one change per group of pages. Those changes need a common set of rules and shared building blocks first, so that they can run next to each other and still produce one look.

## What Changes

- Add the capability `user-interface`. It holds the rules that every page follows: colour roles for both colour schemes, alert colours, type, edges, line styles, focus, selection, the two page widths and the rule for when a list shows columns.
- Replace the values of the design tokens in `client/src/index.css`. Petrol stays the only colour of controls. The page gets a tinted background, cards stay on a lighter surface, and warning and success get tokens of their own next to the error colour.
- Move the header of the pages from a petrol band to the page colour and align it with the width of the page below it.
- Introduce two named widths, one for reading and filling in and one for lists. No page states a width as a number. A section runs from edge to edge whenever its column reaches the edge of the screen, and becomes a card as soon as it does not.
- Build the shared blocks that at least two groups of pages need: day strip, presence bar, alert with three kinds, choice group, chips and status signs. Existing pages take the restyled alert, choice group, chips and status signs at once. The new day strip replaces the one of the response page, and the new presence bar replaces the bar of the overview.
- Put the HTML part of every mail into one frame with the language of the recipient, both colour schemes and a layout for narrow screens. The content of the four mails stays as it is.
- Add rules for the tone of texts, for the names of actions and for the words that name a status. The three series of status words keep their places. Texts that break a rule today change, such as the count of one bed without its noun and four confirmations that do not repeat the verb of their button.
- Update the rules of the section "User interface" in the architecture documentation and point the reviewer for visual design at the new capability.

The pages keep their current structure. After this change they show the new colours, type and edges in the old layout until the change for their group lands.

These parts of the redesign are not in this change, because each belongs to one group of pages:

- The response page, including the removal of the two hints "Only organizers read your comment." and "Only organizers see your car and free seats." The requirement "Notice on the response page" of the capability `responses`, both catalog texts and their tests belong to that page.
- The overview, the lists of gatherings and members, the forms, the sign-in pages and the content of the mails.
- Blocks that only one group of pages uses, such as the bar of the tally, the date block of the gathering list and the button that withdraws a deletion.
- Rules that only a rebuilt page can show, such as where the title of a page sits or what an empty list offers. design.md lists them with the page that adds each to the capability.

Rides (#127), a new link by mail address (#128), restoring a deleted member (#129), a contact on the page of an invalid link (#130) and the name of the ensemble in mails and the header (#131) are features of their own.

## Capabilities

### New Capabilities

- `user-interface`: The rules for the look and the behaviour that every page shares, and the shared blocks that show a gathering's days, a period of presence, an alert, a choice and a status.

### Modified Capabilities

- `mail-delivery`: Adds a requirement for the frame of the HTML part of every mail.
- `localization`: Adds requirements for the tone of texts, for the names of actions and for the words that name a status.

## Impact

- Client: `client/src/index.css`, the root layout, the page title, the shadcn components in `client/src/components/ui/`, the status badge and new shared components in `client/src/components/`. Every route changes its width classes. No new dependency. The components stay on Radix with the style `radix-nova`.
- Server: the module `mail` wraps the HTML part in the frame when a mail enters the outbox. The catalogs in `server/locales/` change the texts about beds, four confirmations and the name of the copy button in the list of members. They gain the texts for the length of a long gathering and for the day of the month above a presence bar and lose the name of the old day strip.
- API and database: no change. Mails that wait in the outbox during an update keep their old HTML part.
- Tests: the end-to-end test for contrast covers the new tokens and the alert colours. Client integration tests cover the shared blocks. Tests of the module `mail` cover the frame.
- Documentation: `docs/arc42/08-cross-cutting-concepts.md`, `docs/arc42/12-glossary.md` and `.claude/agents/reviewer-ui.md`.
