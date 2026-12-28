# Tasks

## 1. Days instead of the link

- [x] 1.1 On the page of one invitation, pass `formatSpan(firstDay, lastDay, locale)` as `subtitle` to `PageTitle`, remove the link and its wrapper and give the paragraph of the status the classes `-mt-2 max-w-reading`, as design.md describes. Verify with a test in `invitation.integration.test.tsx` that the days stand below the main heading in English and in German and that the main area holds no link with the title of the gathering, and with a second one that they also show for a cancelled and an ended gathering
- [x] 1.2 In the test 'leaves the focus on a link the organizer moved to while "Resend" ran' of the same file, move the focus to "Save response" and say "control" instead of "link" in its name. Verify that it passes and still fails on its last assertion when the focus returns to "Resend" regardless of where the organizer moved it
- [x] 1.3 In `client/e2e/two-groups.e2e.ts`, let the test 'long title of a gathering wraps at the reading width above two groups' check the scenario "Long title of the gathering" of the delta spec instead of the link and rename it to match, and let 'focus passes the left group before the right one' expect that the first Tab from the main heading of the invitation lands in the left group. Verify that the tests of this file pass

## 2. Check in the browser

- [x] 2.1 Open the page of one invitation at 1280 px and at 390 px, in light and dark, and next to it the page "Line-up at this gathering" of the same gathering. Verify that the line with the days looks the same on both pages, that the status stands 0.5rem below it and that the page does not scroll sideways at 390 px with the text at 200 %
