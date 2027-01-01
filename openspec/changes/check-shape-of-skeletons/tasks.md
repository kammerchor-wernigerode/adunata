# Tasks

## 1. Helper and markers

- [x] 1.1 Let `SkeletonLine` pass the attributes of its element on, so that it can carry `data-part`. Verify with `pnpm run build` and `pnpm run lint`.
- [x] 1.2 Mark the parts of the responses with the same `data-part` in skeleton and content: summary, staffing, staffing row, search, filters, sorting and grouping, number of members, group heading and group. Mark the parts of the head the same way: links to the neighbours, place, title, button to edit, days and each optional line, which are times, projects, cancelled, ended, deadline and description. Keep the existing names. Verify that `pnpm run test:integration` passes for the page of a gathering.
- [x] 1.3 Write the helper `client/e2e/skeletonShape.ts` as the design describes. Its message names each part that differs with both positions.
- [x] 1.4 Use the helper in `loading.e2e.ts` for the skeleton of the responses at both widths and in both languages. It replaces the function `tops` and the comparison of three edges, and the check that the invitations stand below the window stays. Verify that the test fails on an assertion that names the missing group heading.

## 2. Skeleton of the responses

- [x] 2.1 Draw the heading of the first group above the rows in `OverviewSkeleton`, with the distance and the line height of the real heading. Verify that the test at 1280 px passes and that the one at 390 px now names the part after the filters with a difference of 2 px.
- [x] 2.2 Give the chips of `OverviewSkeleton` the gap of the real chips. Verify that the test from 1.4 passes at both widths and in both languages.

## 3. Skeleton of the whole page

- [x] 3.1 Add three tests to `loading.e2e.ts` through the helper, at both widths and in English. "Page opened from the gathering list stays in place" and "Gathering without a deadline and a description from the list" open the gathering from the gathering list and hold the gathering. "Direct visit" holds the gathering and the list and names the button to edit, the deadline, the description and the actions of the summary as parts that come with the answer. Verify that each fails on an assertion.
- [x] 3.2 Move the conditions of the optional lines in the head into one function that the page uses. Share the condition of `GatheringTimes` with it and render the lines in one component. Cover the function with a unit test for a gathering with every line, with none, a cancelled and an ended one. Verify that it passes and that the integration tests of the page pass unchanged.
- [x] 3.3 Let `GatheringSkeleton` look up its gathering in the gathering list and draw the lines as the design describes, with the real texts in `SkeletonWords`. Give `SkeletonWords` a prop for the number of bars with three as default and use 40 for the description. Cover "Cancelled gathering from the list" and "Gathering list arrives before the gathering" in `loading.integration.test.tsx`. Verify that these tests and those from 3.1 pass.
- [x] 3.4 Show the place of the actions of the summary as the requirement "Place of the actions in the skeleton of the summary" says, in the skeleton of the page and in that of the responses. Put the gathering into the gathering list of the data of `loading.e2e.ts`. Cover both scenarios in `loading.integration.test.tsx`. Verify that they and the tests from 1.4 and 3.1 pass.
- [x] 3.5 Leave the group heading out of `OverviewSkeleton` when the organizer chose no groups for this gathering. Cover "Responses without groups" in `loading.integration.test.tsx` and verify that it passes.

## 4. Documentation

- [x] 4.1 Describe in the section "End-to-end tests" of `CONTRIBUTING.md` how a new skeleton gets its test: the same `data-part` on both sides, the marker passed to a shared component or a wrapper around it, one call of the helper, and the names of the parts that come with the answer. Link to the requirement about known and unknown lines. Say what the helper does not see: colours and widths, the inside of a part, anything below the start of the first list, chips or sentences that wrap differently with other data, and fonts that arrive late. Verify with `python3 dev/markdown_links.py`.
- [x] 4.2 Add the comparison of a skeleton with its content, for which the test itself answers the requests, to the row "End to end" in the section "Testing" of `docs/arc42/08-cross-cutting-concepts.md`. Verify with `python3 dev/markdown_links.py`.
- [x] 4.3 Add the exception of a line that only the answer tells to the entry "Skeleton" in `docs/arc42/12-glossary.md`. Verify with `python3 dev/markdown_links.py`.

## 5. Place of the window

- [x] 5.1 Let the helper compare how far the window is scrolled before and after the data arrive, and add a test for "Press far down in the list" to `loading.e2e.ts` at both widths. Verify that they fail on an assertion.
- [x] 5.2 Set the window to the top when the skeleton of a page appears after a press and focus the main area without scrolling. Keep the scrolling of the link to skip to the content. Verify that the tests from 5.1 and the existing tests of that link pass.

## 6. Integration

- [x] 6.1 Run `pnpm run build`, `pnpm run lint`, `pnpm run test:integration`, `pnpm run e2e` and `python3 dev/comments.py`. Verify that all of them pass.
