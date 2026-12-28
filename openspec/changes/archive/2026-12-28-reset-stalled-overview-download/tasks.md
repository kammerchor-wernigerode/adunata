# Tasks

All paths are below `client/src/routes/_organizer/gatherings/$gatheringId/`. The tests go into the block "download the overview" of `overview.integration.test.tsx` and use its helpers.

## 1. State per gathering

- [x] 1.1 Add tests that open two gatherings, so that the data of both is in the cache, and then go from the first to the second through the history of the router. Cover the six scenarios of "State of the overview download per gathering" and "Overview download after leaving the overview": an earlier failure shows no alert on the second gathering, a press there during a held download of the first sends a request for the second and saves its file, and a late failure and a late success of the first show no alert on the second, while the late success still saves the file of the first. After a return to the first gathering, a late failure shows its alert and a press during the held download sends no second request. Verify that the tests of the earlier failure, of the press and of the late failure fail on an assertion before task 1.2
- [x] 1.2 Move the state of the download into the hook `-components/useOverviewDownload.ts`, which keeps it in memory per gathering, as design.md describes, and clear it after each test of the download. Verify that the tests of 1.1 and the existing tests of the file pass

## 2. Time limit

- [x] 2.1 Add tests that replace `AbortSignal.timeout` with a spy whose signal the test aborts, as design.md describes. Cover the three scenarios of "Time limit of the overview download": no answer, a body that stalls after its first bytes, and a next press after either of them that sends a second request and saves the file. Check that the limit is 30,000 ms, that nothing is saved at the limit and that search and rows stay. Verify that the tests fail on an assertion before task 2.2 and that none of them waits for the real limit
- [x] 2.2 Pass the signal with the limit to the `fetch` in `-components/useOverviewDownload.ts`, with the limit in a named constant. Verify that the tests of 2.1 and the existing tests of the file pass, including the one that sends one request for two presses

## 3. Announcement and organizer

- [x] 3.1 Add tests for the scenarios of "Announcement of a failure after a return" and "Overview download of another organizer". Verify that they fail on an assertion before task 3.2
- [x] 3.2 Leave `role="alert"` off in `-components/DownloadOverview.tsx` while the alert shows from the opening of the overview, set the key in `-components/Overview.tsx` and add the id of the organizer to the key of `-components/useOverviewDownload.ts`, as design.md describes. Verify that the tests of 3.1 and the existing tests of the file pass
