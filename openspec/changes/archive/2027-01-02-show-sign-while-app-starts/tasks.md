# Tasks

## 1. Sign of the start

- [x] 1.1 Add the sign next to `#root` in `client/index.html` and its delaying animation to `client/src/index.css`, also under reduced motion, and link the style sheet in the head of the entry page, as `design.md` describes. Verify in the built client, with the request for the script held, that the spinner or the two lines appear and that the browser reports no violation of the content policy.
- [x] 1.2 Add the function that ends the sign to `client/src/lib/` and call it from `PageTitle`, `PageSkeleton` and `CatalogUnavailable`. Let the frame of the public pages remove a sign that is still hidden. Count the shortest time from the first frame that shows the sign. Correct the comment of `CatalogUnavailable`, which calls its notice the only text written into the client. Verify that the sign leaves the document on a page, on a personal link whose data is slow, on an error page and on the notice about missing texts.
- [x] 1.3 Add `client/e2e/start.e2e.ts`. It holds requests and reads or sets the time of the animation instead of sleeping. Verify that it covers the scenarios of "Sign of the start", "End of the sign of the start", "Start on a personal link", "Words of the start" and "Session takes longer than 1 second", with the same element before and after the script runs and with the least time of 500 milliseconds.
- [x] 1.4 Update "Localization" and the table of "User interface" in `docs/arc42/08-cross-cutting-concepts.md` and the row "Localization" in `docs/arc42/04-solution-strategy.md`. Verify that `python3 dev/markdown_links.py` prints nothing.

## 2. Line of the name

- [x] 2.1 Give `client/src/app/EnsembleName.tsx` the least height of one line. Verify with an end-to-end test that holds `/api/legal-links` that the destinations or the main area keep their top edge when a name of one line arrives and when the request fails, at 1280 px, at 390 px and at 390 px with the text at 200 %, and that the case at 200 % fails without the change.
