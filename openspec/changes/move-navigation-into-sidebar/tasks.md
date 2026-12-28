## 1. Components and texts

- [x] 1.1 Read the brief of the navigation that the local instructions name, with the sections "Sidebar", "Schmale Fenster und Telefon", "Ausrichtung", "Blöcke, die auf- und zuklappen", "Seiten ohne Anmeldung" and "Barrierefreiheit" of its concept and the states 1, 8, 9, 11, 12 and 16 of its prototype
- [x] 1.2 Add `sheet` and `sidebar` with the command line tool of shadcn and reduce them as the design says, without comments, `use-mobile`, `skeleton` and `--sidebar-*` tokens
- [x] 1.3 Extend the rule in `client/src/index.css` that dims the room of the scroll bar to the overlay of the sheet, and name the widths of sidebar, dialog and block there
- [x] 1.4 Add the three texts of the design to `server/locales/en.ftl` and `server/locales/de.ftl`

## 2. Frame and navigation

- [x] 2.1 Add `client/src/app/destinations.ts` and let `OrganizerNavigation` render it with the look of the specs, with a test for the current destination under `/projects`, under `/settings/sections/new` and on an unknown address
- [x] 2.2 Move the sign-out into a hook that the organizer frame calls, and place its message directly above the trigger
- [x] 2.3 Give `AccountMenu` a trigger over the whole width with a wrapping name, the menu that opens upwards and the form for a low window
- [x] 2.4 Let `PageFrame` measure its width and draw the block with sidebar or header, with the main area at the same place in the tree in both forms
- [x] 2.5 Give the header of the narrow frame the language select in every case and the link "To the gatherings" with a session

## 3. Dialog and focus

- [x] 3.1 Build the dialog "Menu" with navigation and account menu, which stays open until it has slid out
- [x] 3.2 Close it on every navigation through `onBeforeNavigate`, and return the focus to "Menu" only when the path stays the same
- [x] 3.3 Turn the focus after a change of the page into one function that waits for the dialog, and call it from `RootLayout` and from the dialog
- [x] 3.4 Move the focus when the form changes in either direction, also with an open account menu

## 4. Blocks at 44rem

- [x] 4.1 Lower the limit of `Staffing`, `OverviewFilters` and `SectionFilters` to one shared constant of 44, and let `Staffing` measure its section with its edges, with columns and boxes following that value
- [x] 4.2 Put the container of the lists of members, sections and invitations around their card, and keep the band between two sections on a phone
- [x] 4.3 Adapt the tests with the old limit, such as `client/e2e/overview.e2e.ts`, and add one at 992 px for the overview and for the member list

## 5. Tests

- [x] 5.1 Adapt the integration tests that use navigation, account menu or header, among them `frames`, `AccountMenu`, `RouteError` and `layout`, and cover the personal link with and without a session
- [x] 5.2 Adapt `client/e2e/frame.e2e.ts`, `overlays.e2e.ts`, `language.e2e.ts` and `invitation.e2e.ts`
- [x] 5.3 Add `client/e2e/navigation.e2e.ts` for the place of the block at 1280, 1440, 1920 and 2560 px, the forms at 991 and 992 px and with text at 200 %, the sidebar on a long page and in a low window, and the order of the focus
- [x] 5.4 Cover the dialog there: lock and focus while it slides out with motion on, a fast and a slow answer after a choice, the page already shown, Escape with the account menu open, a failed sign-out, the change of the form in both directions, and the Content Security Policy
- [x] 5.5 Cover the account menu there in the four low windows of the spec with text at 200 %, and run axe on the three states of the spec

## 6. Pages and documentation

- [x] 6.1 Check list, form, overview of a gathering, project and settings at 390, 768, 992, 1280, 1920 and 2560 px, with text at 200 %, with a long name of the ensemble, in light and dark, and compare them with the prototype without its breadcrumbs, skip link and second groups
- [x] 6.2 Update sections 5, 8 and 12 of `docs/arc42/` as the design lists them, and run `python3 dev/markdown_links.py`
- [x] 6.3 Run `python3 dev/comments.py` and remove comments that no longer hold in the changed files
- [x] 6.4 Name in the build report, for the pull request, that nobody tested with a screen reader, a real device, Firefox or Safari
