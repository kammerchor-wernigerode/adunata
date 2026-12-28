# Tasks

## 1. Save a file in one place

- [x] 1.1 Move the steps that hand a blob to the browser under a name from `client/src/participation/CalendarDownload.tsx` into one function in `client/src/lib/` and call it there. Verify that the existing calendar tests in `client/src/routes/_public/invitation/invitation.integration.test.tsx` pass unchanged

## 2. Download on the overview

- [x] 2.1 Let the link in `DownloadOverview.tsx` fetch the file as a blob, take the name from `filename*` of `Content-Disposition` and save it with the function of 1.1, one download at a time, as design.md describes. Verify with tests in `overview.integration.test.tsx` that a file with umlauts in its name is saved under that name, that two presses during a held request send one request, and that the existing tests of the link pass
- [x] 2.2 Show the error alert below the link after a failure and remove it on the next press that downloads the file. Verify with tests in `overview.integration.test.tsx` for 401, 404, 500, a failed connection and a 200 without a file name that the alert stands in the region with `role="alert"`, nothing is saved and the search and the rows stay. For 401 let the session answer 401 too, so that the test fails if the page moves to the sign-in page. Verify also that a later success removes the alert and that the focus stays on the link after Enter
- [x] 2.3 Leave a press with Ctrl, Cmd or Shift to the browser. Verify with a test in `overview.integration.test.tsx` that the page neither prevents such a press nor requests the file, and with a second test that the alert of an earlier failure stays after such a press
- [x] 2.4 Name the download instead of the link in `docs/arc42/05-building-block-view.md` as a request that the client sends by hand. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Check in the browser

- [x] 3.1 Add an end-to-end test to `client/e2e/overview.e2e.ts` that downloads the file of a gathering with an umlaut in its title from the real server. Verify that the suggested name is the one the server gives and that the file starts with the bytes `EF BB BF`
- [x] 3.2 Add an end-to-end test that enters a search, clears the cookies and presses "Download CSV". Verify that the alert shows and that address and search stay
