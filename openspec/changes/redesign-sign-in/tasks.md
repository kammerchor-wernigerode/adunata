# Tasks

Read first: the section "Redesign" of `CLAUDE.local.md`, then `pages/README.md`, `pages/sign-in.md`, `pages/aus-dem-fundament.md` and the prototype `v9-1/sign-in.html` with `#sent`, `#link`, `#error` and `#invitation`, in the redesign folder that the local instructions name.

## 1. Texts

- [ ] 1.1 Add and change the keys of the sign-in page and the error page in `server/locales/de.ftl` and `server/locales/en.ftl` with the texts of the prototype. Keep `error-unexpected`, `sign-in-mail-subject`, `sign-in-mail-body` and `sign-in-mail-ignore` as they are. Restart the server after the change

## 2. Sign-in pages

- [ ] 2.1 Move the heading of `RequestSignIn.tsx` into its `Section`, add the introduction, show a failure of sending as an `Alert` of the kind `error` in a live region that exists before it, and lock field and button while sending
- [ ] 2.2 Add the sent state as its own component in `client/src/routes/sign-in/-components/`, shown in place of the form after a successful request, with focus on its heading. "Andere Adresse eingeben" returns to the form with the address kept and focus on the mail field
- [ ] 2.3 Move the heading of `ConfirmSignIn.tsx` into its `Section` and show a failure of confirming as an `Alert` of the kind `error`
- [ ] 2.4 Show the expired link with its heading, text and "Neuen Link anfordern" in place of the confirmation, with focus on its heading. "Neuen Link anfordern" shows the request with focus on "Anmelden"
- [ ] 2.5 Extend `client/src/routes/sign-in/sign-in.integration.test.tsx` with the scenarios of "Sign-in by mail link" and "No disclosure of accounts": sent state with focus, another address with the kept address and focus, failure alert, expired link with focus, back to the request with focus, headings inside the section, no axe violations
- [ ] 2.6 Test that the entry "English" of the language switcher carries `lang="en"`, unless a test already proves it

## 3. Error page

- [ ] 3.1 Rebuild `client/src/components/RouteError.tsx` with a `Section`, the heading, `error-page-text` and "Erneut versuchen", the heading inside the section without an organizer and above it with one. The retry works as today
- [ ] 3.2 Add an integration test of the error page: heading inside the section on the sign-in page, above the section on a page of an organizer, the text announced, a retry that shows the page once the server answers

## 4. Evidence and write-back

- [ ] 4.1 View the request, the sent state, the confirmation, the expired link and the error page in light and dark, at 390 px and 1280 px, and with 200 % text without scrolling sideways. View the error page on the sign-in page, the response page and a page of an organizer. Use test data only and record the evidence in the pull request. Name as open what the worktree cannot check because it has no services of its own
- [ ] 4.2 Name screen readers, Windows in contrast mode and the largest text on a phone as open checks in `build.md` of the job and in the pull request
- [ ] 4.3 Write back to the redesign folder before the pull request, with "PR folgt" in place of its number: the section "Stand nach dem Change" in `pages/sign-in.md`, the sentence about the device for `pages/mails.md` under "Offene Befunde", and what holds for every page under "Für alle Seiten" in `pages/README.md`. These files are outside the repository
