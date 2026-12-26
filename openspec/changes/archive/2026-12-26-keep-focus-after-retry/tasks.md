# Tasks

## 1. Shared alert

- [x] 1.1 In `client/src/components/LoadFailed.tsx`, after a successful retry, wait for `notifyManager.schedule` before looking for the heading, and fall back to `main h1` when no element has the id. Keep the check of the current focus. Leave the focus alone while a "Try again" pressed later still loads. Verify with an integration test of the scenario "Another part retried afterwards" and verify that the existing focus tests in `settings.integration.test.tsx`, `members.integration.test.tsx` and `projects.integration.test.tsx` pass.
- [x] 1.2 Update the accessibility table in `docs/arc42/08-cross-cutting-concepts.md` as the design describes, following the skill `arc42`. Verify that the row names no single page for this rule and that `python3 dev/markdown_links.py` prints nothing.
- [x] 1.3 In `client/src/hooks/useRetry.ts`, keep an earlier retry that fails from taking the focus while a "Try again" pressed later still loads. Verify with integration tests of the scenarios "Earlier retry fails while a later one loads" and "Only the asked members fail again".
- [x] 1.4 In `client/src/hooks/useRetry.ts`, tell two retries of the same part apart, give the focus only to an alert that the retry made appear, forget the retry on another page and check the focus after a successful retry too. Verify with integration tests of the scenarios "Part retried twice", "Gatherings fail again beside the asked members" and "Page left during the retry", and with a test of a retry of the whole page to edit a section after which only the members fail.
- [x] 1.5 Let the focus rule in the capability `instance-settings` refer to the one in `user-interface`. Verify that `openspec validate keep-focus-after-retry --strict` passes and that the focus tests in `settings.integration.test.tsx` pass unchanged.
- [x] 1.6 In `client/src/hooks/useRetry.ts` and `client/src/components/LoadFailed.tsx`, keep a retry whose page was left from moving the focus to a heading or a "Try again", also after a return to the page, and forget a retry whose alert is gone once it is over. Verify with integration tests of the scenarios "Retry succeeds after another project was opened", "Back on the page before the retry fails" and "Another part fails long after the retry".
- [x] 1.7 In `client/src/hooks/useRetry.ts` and `client/src/components/LoadFailed.tsx`, let a retry name the other parts whose alerts it can make appear and give the focus to no other alert. Name them in `ProjectLineUp.tsx` and on the page "Settings". Verify with an integration test of the scenario "Gatherings fail for the first time during the retry" and verify that the focus tests in `settings.integration.test.tsx` pass unchanged.
- [x] 1.8 In `client/src/hooks/useRetry.ts`, treat a "Try again" pressed while another page is opening as one whose page was left. Verify with an integration test of the scenario "Retry pressed while another project opens".

## 2. Places with the main heading

- [x] 2.1 Pass the id of the page title in `members/index.tsx`, `gatherings/index.tsx` and `settings/sections/index.tsx`. Verify with integration tests of the scenario "Lists with only the main heading", and extend the test of a second failure of the member list for "Retry fails again" only where it does not cover the scenario yet.
- [x] 2.2 Pass it on both invite pages. Verify with integration tests of the scenario "Choice of members to invite" for a project and for a gathering.
- [x] 2.3 Give `SectionForm` a required property for the id of the main heading and pass it from the pages that add and edit a section. Verify with integration tests of the scenarios "Form of a section" and "Focus moved during the load".

## 3. Places with a heading of their own

- [x] 3.1 Name the heading in `DeleteSection.tsx`, `ProjectGatherings.tsx` and `ProjectLineUp.tsx` and give each `tabIndex={-1}`. Verify with integration tests of the scenarios "Deletion of a section" and "Gatherings and line-up of a project", which also check the `tabIndex`.
- [x] 3.2 Name the heading in `ProjectAsked.tsx` and give it `tabIndex={-1}` in both branches. Verify with integration tests of the scenarios "Asked members of a project", "Asked members after a lost connection" and "Nobody is asked", each of which waits for the focus on an element that is still on the page.

## 4. Guard for later uses

- [x] 4.1 Make `focusAfterwards` required in `LoadFailed`. Verify that `pnpm run build` in `client/` passes and that it fails while one caller leaves the property out, then restore that caller.
