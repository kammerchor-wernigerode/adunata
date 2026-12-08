# Design

## Context

The overview of a gathering lives in `client/src/routes/_organizer/gatherings/$gatheringId/-components/`. `Overview.tsx` holds the filter state as `Criteria` and renders `OverviewSummary`, the search, `OverviewFilters`, the view controls, the count in a live region and `OverviewList`. The overview data already carries `sections` in their order and `sectionId` on each row. `rows.ts` has `inSection`, `statuses` and `withAvailableSections`. `OverviewFilters.tsx` counts the chips of the group "Sections" with `inSection` and folds its further filters below 48rem with `useWidthInRem` from `client/src/hooks/`. `client/src/components/TallyBar.tsx` and its CSS draw filled, hatched and dashed shapes. `client/src/routes/_organizer/gatherings/-components/pastYearsStorage.ts` keeps a choice on the device in `localStorage`. The issue #193 settles every behaviour, and intake accepted it as written.

## Goals / Non-Goals

**Goals:**
- A block that compares the sections of a gathering by absolute size and status, and filters the list with one press.

**Non-Goals:**
- A target size per section, grouping the list by section, the section column in the CSV file, sections on the response page, divisions of a section and projects.
- Any change to the server, its API or the data.

## Decisions

The decisions of issue #193 stand as written. They fix place, rows, boxes, sizes, the sentence, both buttons, the focus after a press, the layout in both widths, the fold, the remembered choice, the sentence in the settings and the checks. The spec deltas restate them as requirements. The calls below settle what the issue left open.

- **English texts.** They follow the German ones: "Staffing" for "Besetzung", "One box for each invited member, in groups of five.", "Accepted", "Tentative", "Declined", "Pending" in the legend, "3 of 12 accepted, 2 tentative, 2 declined, 5 pending", "nobody invited", "Alto, filter list", "5 pending, Alto, filter list", "13 sections" and "The overview of a gathering then shows how each section is staffed.". The row without a section reuses `overview-filter-no-section`. Not significant, because texts of the interface change no structure an operator sees.
- **Width of 48rem.** The block folds below the same width as the further filters and uses `useWidthInRem` like `OverviewFilters`. One breakpoint keeps the overview consistent. Not significant, a detail of the interface.
- **One count for block and chips.** The block counts with `inSection` from `rows.ts`, as the chips do, and both count all rows of the gathering, independent of search and filters. Not significant, internal to the client.
- **Filter state stays in `Overview.tsx`.** The block receives `criteria` and `onChange` like `OverviewFilters`, and the focus moves to the count through a ref on the live region, which gets `tabIndex={-1}`. Scrolling uses `scrollIntoView` on that element. Not significant.
- **Storage of the fold.** A file next to the block, modelled on `pastYearsStorage.ts`, keeps one boolean under the key `adunata.staffing-open` and falls back to no choice when storage fails or holds anything else. Not significant, because it stays on the device of the organizer and in no instance.
- **Fold as a disclosure.** The narrow block uses `details` and `summary` like the further filters, with the count of sections in the summary while folded. In a wide container the summary is hidden and the block is open. Not significant.
- **Pending button only with pending members.** A sentence without a pending part has nothing to press, so no button stands there. Not significant.
- **Boxes in CSS.** The boxes reuse the patterns of the tally bar in `client/src/index.css`, so hatching, stripes and forced colours stay alike. Not significant.

No decision is architecturally significant, so the change drafts no record.

## arc42

No section of `docs/arc42/` changes. The block adds no building block, runtime flow or cross-cutting concept. A choice on the device already exists for the language in "Cross-cutting concepts", and the fold is a detail of the interface.

## Risks / Trade-offs

- [The block changes the shared filter state] → The scenarios check that the buttons leave the search and other groups alone and that block and chips show the same numbers.
- [Many states across width, text size and colour mode] → End-to-end checks with 4 and 13 sections, a section of more than 25 members, light and dark and forced colours. Screen readers, Windows in contrast mode and the largest text on a real phone stay open in the pull request.
