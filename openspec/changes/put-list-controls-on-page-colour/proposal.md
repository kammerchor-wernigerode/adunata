# Proposal

## Why

The capability `user-interface` puts the controls that act on a list on the page colour, yet the search field, the chips, the trigger "More filters" and the selects of the lists are filled with the surface colour of a card. The member list kept that fill when it got its section filter, so that it would not differ from the overview of a gathering. This change moves the controls of every list at once, so that all pages stay alike.

## What Changes

- The controls that act on a list and stand directly on the page, outside a section and outside a form, are filled with the page colour instead of the surface colour:
  - member list: the search field, the chips "All", "Active" and "Inactive", the trigger "More filters" and the section chips it reveals
  - overview of a gathering: the search field, the status chips, the trigger "More filters", the chips of sections, beds and cars it reveals, and the selects "Sort by" and "Group by"
  - list of gatherings: the chips that choose the order
- Each trigger "More filters" keeps the page colour while it is expanded, where it takes the surface colour today.
- Edge, size and the states hover, focus, chosen and disabled stay as they are in light, dark and forced colours. A chosen chip keeps the selected surface, the edge in the primary colour and its check mark.
- The shared defaults of the search field, the chip, the input, the select and the variant `outline` of the button keep the surface colour, so the same controls inside forms and dialogs look as they do now. That covers the search field and the chips of both pages "Edit line-up", of the choice step of the invite flow and of the members field of the form of a section.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: the requirement "Sections reach the edge on a narrow screen" says that the controls of a list are filled with the page colour and that the same controls inside a form keep the surface colour.

## Impact

- Client only. `client/src/routes/_organizer/members/index.tsx`, `client/src/routes/_organizer/members/-components/SectionFilters.tsx`, `client/src/routes/_organizer/gatherings/$gatheringId/-components/Overview.tsx`, `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewFilters.tsx` and `client/src/routes/_organizer/gatherings/-components/GatheringOrder.tsx`.
- No change to the server, the API, the texts or the layout of the filters.
