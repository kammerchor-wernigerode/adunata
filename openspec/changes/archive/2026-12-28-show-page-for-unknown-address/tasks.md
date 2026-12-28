## 1. Page for an unknown address

- [x] 1.1 Add the three texts of the design to `server/locales/en.ftl` and `server/locales/de.ftl`. The checks of the catalogs pass
- [x] 1.2 Set `notFoundMode: 'root'` in `client/src/router.ts` and give `client/src/app/NotFound.tsx` heading, text and link as the design says, without the branch for a surrounding frame. No file under `client/src` holds "Not Found" as a text any more
- [x] 1.3 Extend the tests of the unknown address in `client/src/app/frames.integration.test.tsx`: frame, place of the heading and target of the link with and without a session for the three addresses of "Frame by session", no request for the gathering on `/gatherings/5/no-such-page`, the page while the session does not load, and the German texts

## 2. Focus and navigation

- [x] 2.1 Move the focus to the main heading when the page opens. Integration tests cover the first load with and without a session and the change from another page
- [x] 2.2 Share the lookup of the opened route between `useBreadcrumbs` and `OrganizerNavigation`, and mark no destination on an unknown address. An integration test covers the four addresses of "Navigation of the organizer area", and the tests of the breadcrumbs still pass

## 3. Documentation

- [x] 3.1 Update section 8 of `docs/arc42/` as the design lists it. `python3 dev/markdown_links.py` prints nothing

## 4. Check of the page

- [x] 4.1 Add an end-to-end test that runs axe on `/no/such/page` and checks that it scrolls only vertically, with and without a session, at 390 px and 1280 px, in light and dark
- [x] 4.2 Look at the page in the same eight states and compare it with the specs of this change
- [x] 4.3 Add an end-to-end test that the skip link works on `/no/such/page` and `/gatherings/5/no-such-page` with a session at 390 px and 1280 px
- [x] 4.4 Add an end-to-end test with motion on at 390 px that the dialog "Menu" goes, the main heading has the focus and the page scrolls after a choice on `/no/such/page` and after a step back to it
- [x] 4.5 Name in the build report, for the pull request, that nobody tested with a screen reader, a real device, Firefox or Safari
