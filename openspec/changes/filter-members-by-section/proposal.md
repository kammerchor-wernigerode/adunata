## Why

An organizer cannot narrow the member list to one section. The list filters only by active and inactive members, so an ensemble of about 100 members has no way to see who plays or sings in a section, and no way to see which members have no section yet. Issue #161 decided this filter, but only the select in the form of a member and the section in each row were built.

## What Changes

- The member list gets the filter group "Sections", in German "Register", with one chip per section in the order of the sections and the chip "No section", in German "Ohne Register", after them while a member has no section. Each chip names the number of its members, active or not.
- The chips switch on and off on their own and work together with "Show" and the search.
- In a narrow container the group sits in the disclosure "More filters", in German "Weitere Filter", which names the number of chosen chips. In a wide container it stands open.
- The chosen chips are part of the address of the page in the search parameter `sections`, so that a link can open the member list with a section or "No section" chosen.
- The reset of an empty member list clears the chosen chips too.
- An ensemble without a section sees no group and no disclosure.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `member-roster`: the member list gains the section filter, its counts, its disclosure and its place in the address. The reset, the empty text, the announcement and the paging take the section filter into account.

## Impact

- Client: `client/src/routes/_organizer/members/index.tsx` and a new component in `client/src/routes/_organizer/members/-components/`. Tests in `client/src/routes/_organizer/members/members.integration.test.tsx` and a new end-to-end test in `client/e2e/`.
- Texts: the catalog entries `overview-filter-sections`, `overview-filter-no-section`, `overview-filter-more` and `overview-filter-active` are reused. No new entry.
- Server, API and database stay unchanged, because the client already loads every member and every section and filters the list itself.
