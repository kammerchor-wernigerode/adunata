## 1. Tests that count requests

- [x] 1.1 Make "loads nothing on a chip", "loads the members again on \"Members\" in the header" and "drops the chips and loads the members again on \"Members\" in the header" in `client/src/routes/_organizer/members/members.integration.test.tsx` wait until the router is idle and `queryClient.isFetching()` is 0 before they compare a count of requests. Verify: the three tests pass with `pnpm run test:integration` in `client/`.

## 2. History of the member list

- [x] 2.1 Add a test for the scenario "Chip on and off, then Members" of `member-roster`: start on a memory history `['/gatherings', '/members']`, turn "Alto" on and off, choose "Members" in the header, check that a second `GET /api/members` goes out, that `router.history.length` is unchanged and that one `router.history.back()` shows `/gatherings`. Verify: it fails on the current code.
- [x] 2.2 Add a test for the scenario "Back and Forward within the member list": with the entries `/members?sections=3` and `/members`, go back and forward and check one more `GET /api/members` after each step, waiting until no query fetches. Verify: `pnpm run test:integration` in `client/`.
- [x] 2.3 Replace the history mark of the chip with the chip mark of design decision 1 in `client/src/routes/_organizer/members/index.tsx`, keep the state of the entry with `state: true` and remove `sectionChip` from `HistoryState` in `client/src/router.ts`. Verify: 2.1, 2.2 and every test of the section filter pass, among them "loads nothing on a chip", "leaves the member list on Back after a chip" and "keeps the alert of a deletion after a chip".
- [x] 2.4 Add a test for the scenario "Chip off during the session check, then Members" of `member-roster` that opens `/members?sections=3`, holds the session check, turns "Alto" off and chooses "Members" in the header before the session answers. Check one more `GET /api/members`. Verify: it fails with a mark that holds only the href of the chip and passes with the mark of design decision 1.

## 3. Chip chosen right before leaving

- [x] 3.1 Add a test for the scenarios "Chip during the session check, then Gatherings" and "Back after leaving with a chip": hold the session as "adds up two chips chosen while the session reloads" does and the gatherings with `holdGatherings`, turn on "Alto", choose "Gatherings" in the header, check the chip and the list while both are held, release both in `finally`, then go back and check the path `/members`, the chosen section 3 in the search and the chip. Then navigate to that same address again and check one more `GET /api/members`. Verify: run it on the current code and note whether it fails.
- [x] 3.2 Only if 3.1 failed, apply design decision 2 in `index.tsx`. Verify: 3.1 and "keeps chips, page and count while another page loads" pass.

## 4. One load on a failed reload

- [x] 4.1 Add tests for the scenarios "Reload answered with an error status" and "Reload without an answer" of `member-roster`, with `counted`-style handlers that answer the second `GET /api/members` with status 500 or with `HttpResponse.error()`, waiting until no query fetches before the count. Verify: run them on the current code and note which fails.
- [x] 4.2 Only if a test of 4.1 failed, apply design decision 3 in the loader of `index.tsx`. Verify: 4.1 and "loads the members again on \"Members\" in the header" pass.

## 5. Report

- [x] 5.1 State under `## Summary` of `build.md` whether 3.1 and 4.1 reproduced their gap and what changed for each, as design decision 4 says. Verify: `build.md` names both.
