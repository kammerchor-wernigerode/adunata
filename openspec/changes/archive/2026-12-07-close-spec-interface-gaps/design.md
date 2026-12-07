## Context

Issue #170 lists eight small gaps. Five are requirements that disagree with code that is right. Three are controls whose name or description a screen reader misses. The issue and its comments settle every choice of design, and this change records them.

## Goals / Non-Goals

**Goals:** make the five requirements follow the code, and make the three controls name or describe themselves. Each changed requirement keeps its meaning for everything else it covers.

**Non-Goals:** a limit for reminders, checks with real screen readers, any visible change on a page or in a mail.

## Decisions

1. The remind outcome says "sent", not "queued", because an organizer never sees the outbox. The catalogs stay as they are.
2. The scenario "Rules of the style" names the dark label of the button as the one exception to the rule about `!important`, because the code is right and the scenario "Dark scheme" asks for that label. The test in `server/src/mail.rs` already allows it, since it only rejects selectors that reach every link.
3. "Links" covers links on pages. A link in a mail keeps the weight of body text and follows `mail-delivery`. Decided by the author in the issue, so no mail changes.
4. An entry of the places field keeps `rounded-md`, 0.4rem in the theme, and "Edges and corners" names it as the one exception for chips. The design drew it this way.
5. The bar that runs down while a deletion can be withdrawn keeps the primary colour and "Primary colour" lists it.
6. The calendar hint gets an `id` and the button `aria-describedby`, as `DownloadOverview.tsx` does for its notice. The `id` comes from `useId`, so two instances never clash.
7. The language group in the account menu gets `aria-labelledby` pointing to its `DropdownMenuLabel`, which gets an `id` from `useId`.
8. Both number fields of the response form are `required`, as decided by the author. The form keeps `noValidate` and its own messages, so `required` changes only what assistive technology announces.

None of these decisions is architecturally significant, because neither an operator nor a running instance notices them beyond an attribute for assistive technology. No decision record is drafted.

## arc42

No section of `docs/arc42/` changes, because the change adds no concept and no building block.

## Risks / Trade-offs

- `required` on the beds field could make a browser validate natively. The form sets `noValidate`, so it does not.
