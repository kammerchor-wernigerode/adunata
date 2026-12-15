## Context

`client/src/routes/_organizer/members/index.tsx` loads every member with `GET /api/members` and every section with `GET /api/sections`. It filters, sorts and pages the list in the client. Search, the filter "Show" (`type Filter = 'all' | 'active' | 'inactive'`) and the page live in React state. "Show" is a `RadioGroup` of chips with only an accessible name, and it keeps that form. The issue says the server filters and pages the list. The code shows it does not, and `list_members` in `server/src/members.rs` returns every member.

The overview of a gathering already has the same group. `client/src/routes/_organizer/gatherings/$gatheringId/-components/OverviewFilters.tsx` builds it with `ToggleGroup` from `client/src/components/ui/toggle-group.tsx`, a `<details>` disclosure and `useWidthInRem` from `client/src/hooks/useWidthInRem.ts`, which opens the groups from 48rem. Its helpers `inSection`, `SectionFilter` and `withAvailableSections` sit in the route-private `rows.ts` of the overview.

## Goals / Non-Goals

**Goals:**
- Build the filter by section as the issue's Decisions and the delta spec of `member-roster` describe.
- Keep server, API, database and catalog unchanged.

**Non-Goals:**
- The number of members in the list of sections and the line about members without a section, which a later issue builds and links to this filter.
- The list "Members" in the form of a section.
- A filter by project or by line-up.
- Search, "Show" or the page in the address.
- Changing `OverviewFilters.tsx` or the overview.

## Decisions

Every point under Decisions in issue #234 is a decision of this change and the builder follows it as written: the group "Sections" with one chip per section in their order and the number of members, the chip "No section" after them while a member has no section, chips that switch on and off on their own and add their members, the combination with "Show" and the search, numbers that count every member of a section and ignore search and "Show", the disclosure "More filters" in a narrow container with "(N active)" and the open group in a wide one with the label beside the first line of the chips, the reset that clears the section filter, no group and no disclosure without a section, the chosen chips in the address of the page and the reflow at 320 px and at 390 px with text at 200 %. None of the decisions below is architecturally significant, because each one stays inside the client page and neither an operator nor the server notices it.

1. **Filtering in the client.** The page filters by section the way it already filters by search and "Show". The server stays unchanged. Alternative: a query parameter for `GET /api/members`. Rejected, because the page already holds every member and would have to filter twice.
2. **Address.** The file route gets `validateSearch` with the optional search parameter `sections`, a comma-separated list of section ids and `none`, the values the overview uses for its section chips. Without a chosen chip the parameter is absent and the address is `/members`. `validateSearch` returns `{ sections?: string }`, the value turned into a string, and the page splits it at the commas. The router keeps its default serialization, which JSON-parses values. It reads `sections=3` as the number 3 and `sections=3,none` as a string, which `String` both turns into the list. When the page writes a single id, the router quotes it as `sections=%223%22`, and that address restores the same chip. Alternative: a custom `parseSearch` and `stringifySearch` for the router. Rejected, because they would change the address of every route for a cosmetic gain. Alternative: a JSON array, which the router writes by default. Rejected, because a hand-written link such as `/members?sections=none` would not parse as an array. The issue left the name open.
3. **Values without a chip.** The page keeps only values that name a chip on the page, such as an id of a current section, or `none` while a member has no section. Every other value does not filter, does not count in "(N active)" and does not count as a filter for the empty text and the reset button. The address keeps the value until the next change of the chips, which writes only the chosen chips.
4. **History.** A change of the chips replaces the current history entry and carries the current history state over, so the Back key leaves the member list and the alert after deleting a member stays. Alternative: a new entry per chip. Rejected, because "Show" and the search add no entry either.
5. **Texts.** The group reuses `overview-filter-sections`, `overview-filter-no-section`, `overview-filter-more` and `overview-filter-active`, whose English and German texts match the issue word for word. The empty text reuses `members-empty-filter` and `members-empty-both`, which count a chosen chip as a filter. The count `members-range` stays unchanged and names only "Show", because the issue asks for no new count text. The issue left this open.
6. **Disclosure.** The width from which the group stands open is 48rem, as in the overview. The disclosure is closed when the page opens, unless the address chooses a chip, so that a link to "No section" shows its chip at once. It also opens when a later address chooses a chip while none was chosen, such as on Back or Forward. A section without members keeps its chip with the number 0, as in the overview. In a narrow container the label "Sections" stands above its chips, as `OverviewFilters.tsx` does, so the rule that the label stays beside the first line of wrapped chips applies from 48rem.
7. **Component.** A new component `SectionFilters.tsx` in `client/src/routes/_organizer/members/-components/` holds the disclosure and the group, after the pattern of `OverviewFilters.tsx` with one difference. The disclosure is the shadcn `Collapsible` from `client/src/components/ui/collapsible.tsx` with an outline `Button` as its trigger, because every control comes from a shadcn component and the capability `user-interface` gives every control an edge in the colour for controls. A wide container renders no trigger and keeps the content open. Alternative: the native `<details>` of the overview. Rejected, because it is a styled native element. The test whether a member is in a chosen section and the cleaning of the chosen values sit next to it in the members route, because `rows.ts` of the overview is private to its route. Alternative: move `inSection` and its type to `client/src/lib/`. Rejected, because the overview tests rows and the member list tests members, and the shared part is one line.
8. **Page and announcement.** A change of the chips returns to page 1 and the status region announces the new count at once, as a change of "Show" does. The existing effect already announces at once when the search did not change.

### Architecture documentation

No section of `docs/arc42/` changes. The building block `members` in `docs/arc42/05-building-block-view.md` keeps its responsibility, and the change adds no concept, interface or quality goal. No decision record is drafted.

## Risks / Trade-offs

- [A single id in the address becomes a number when the router parses it] → `validateSearch` converts the value to a string, and a test opens `/members?sections=<id>` with one id.
- [The disclosure logic of the overview and of the member list may drift apart] → both follow "Further filters of the overview" and the delta spec here, and tests on both pages check the text of the disclosure's head.
- [The width of the container is measured with `ResizeObserver`, which jsdom lacks] → the integration tests fake it the way `overview.integration.test.tsx` already does.
