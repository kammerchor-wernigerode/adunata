## 1. Setting

- [ ] 1.1 Add `ensemble.name` to the known settings in `server/src/configuration.rs`, load it as an optional trimmed name of at most 60 characters without control characters, and report a problem naming `ADNT_ENSEMBLE_NAME` otherwise
- [ ] 1.2 Add unit tests for set, empty, from file, 60 and 61 characters and a line break, next to the tests of `contact_mail`
- [ ] 1.3 Carry the name in the application state next to `contact_mail` and return it as `ensembleName` from `GET /api/legal-links`, with integration tests for set and not set
- [ ] 1.4 Regenerate the client API in `client/src/api/generated/`

## 2. Pages

- [ ] 2.1 Add a hook in `client/src/hooks/` that returns the name to show from `useLegalLinks`: nothing while loading, the ensemble name when set, otherwise `product-name`
- [ ] 2.2 Use it in `RootLayout.tsx` for the header, so that a long name wraps (`min-w-0`, `wrap-anywhere`) and the language select stays in the header
- [ ] 2.3 Use it in `PageTitle.tsx` for the tab, which shows the page title alone while loading
- [ ] 2.4 Add tests for header and tab with and without the name, and for a long name at 320 px without horizontal scrolling

## 3. Mails

- [ ] 3.1 Add the keys of design "Two forms of the changed texts" to `server/locales/en.ftl` and `server/locales/de.ftl` with the texts of the spec
- [ ] 3.2 Pass the optional name into `framed` in `server/src/mail.rs` and render the escaped head above the surface with its light, dark and narrow styles
- [ ] 3.3 Start the plain text part of all four mails with the name and an empty line when it is set
- [ ] 3.4 Pick the texts with the name in the sign-in mail (`server/src/access.rs`) and the reminder (`server/src/invitations.rs`) when it is set
- [ ] 3.5 Add tests: frame with and without the name, escaped name, dark rule, sign-in subject and button with and without the name, reminder line with the name, invitation subject unchanged

## 4. Documentation

- [ ] 4.1 Add the row `ensemble` `name` `ADNT_ENSEMBLE_NAME` to the table in `docs/operating/configuration.md` with the limits and the places that show it, and add to the row of `mail.sender` that its display name should be the name of the ensemble too
- [ ] 4.2 Name the table `ensemble` wherever `docs/operating/configuration.md` lists the tables of the configuration file
