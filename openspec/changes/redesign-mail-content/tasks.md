# Tasks

Read first: the section "Redesign" of `CLAUDE.local.md`, then `pages/README.md`, `pages/mails.md`, `pages/aus-dem-fundament.md` and the prototypes `v9-1/mail-invitation.html`, `mail-invitation-long.html`, `mail-reminder.html`, `mail-cancellation.html` and `mail-sign-in.html` with their sources in `v9-1/src/`, in the redesign folder that the local instructions name. Nothing in the repository, the pull request or a commit names a path of one machine or a real name.

## 1. Texts and dates

- [ ] 1.1 Add and change the keys in `server/locales/de.ftl` and `server/locales/en.ftl` with the texts of the table "Texts" in `design.md`: place line, weekday names long and short, full date for one day, same month, across months and across years, button labels, note, calendar sentence, reminder sentences with and without deadline, reply by mail in both wordings, cancellation body and sign-in body. Reuse `invitation-cancelled-tab`, `day-strip-length`, `sign-in-mail-subject` and `sign-in-mail-ignore`. Remove keys no caller uses any more. Verify with the unit tests of 1.2 and restart a running server after the change
- [ ] 1.2 Add to `server/src/localization.rs` the place line and the full date of a gathering in the language of the member, built from the catalog like `date_span`. Unit tests cover the four cases of the table "Full date" in `design.md` in both languages

## 2. Frame style

- [ ] 2.1 Add rules to the style element in `server/src/mail.rs` for the button, the muted text, the strip and its cells, without changing the structure or widths of the frame. The dark section sets the button to `#9cc3d5` and `#0d1b22` and muted text to `#a9b6bd`, and the dark rules for `.content p` and `a` no longer reach the button or muted text. Extend the tests of `mail.rs` with the scenario "Rules of the style" of `mail-delivery` and keep `frame_colours_links_in_each_scheme` passing

## 3. Mails

- [ ] 3.1 Build the head of a mail about a gathering and the day strip as functions in `server/src/invitations.rs`, with escaped place and title, equal cell widths, `white-space: nowrap` on the numbers, `role="presentation"` and `aria-hidden="true"` on the strip and the struck form for a cancellation. Unit tests cover 1, 3, 7 and 14 days, the cancelled strip and the scenario "Entered values in the head"
- [ ] 3.2 Rebuild `invitation_mail` for invitation and reminder in the order of "Invitation mail" and "Reminder mail", with button, note, separator, description, calendar sentence and legal links, and the plain text part in the same order. Cover the states without deadline, after the deadline, without description and of one day. Update the tests in `invitations.rs` that assert old sentences, such as `mail_without_legal_links`, which expects no `<hr>`, and add one test per scenario of the delta of `invitations`
- [ ] 3.3 Rebuild `cancellation_mail` as the delta of `gatherings` describes, without button, and test its scenarios. Keep the test that the cancellation holds no sentence about answering
- [ ] 3.4 Rebuild `sign_in_mail` in `server/src/access.rs` as the delta of `organizer-access` describes and test its scenarios, including that both parts hold the sign-in link
- [ ] 3.5 Check that every link of the new markup keeps its secret in the fragment, that no log line holds a body and that the HTML part refers to nothing on a network. The existing tests of `mail.rs` and `invitations.rs` pass

## 4. Comparison with the prototypes

- [ ] 4.1 Render every mail to an HTML file with invented data, framed as `enqueue` stores it: invitation of 1, 3, 7 and 14 days, invitation without deadline, after the deadline and without description, reminder with and without deadline, cancellation and sign-in mail, each in German and the invitation also in English. Write the files to a folder in the redesign folder, never into the repository and never under `/tmp`. Use Mailpit when the worktree has its own services, or else a test inside the module `mail` that is not committed. Do not widen the visibility of `framed`
- [ ] 4.2 View each file next to its prototype at 320 px and 1280 px in the light and the dark scheme, without scrolling sideways, including 7 days at 320 px. Fix every difference in layout or text that the decisions in `design.md` do not explain. Measure the contrast of the button label in both schemes at 390 px and 1280 px. Record the images and the measured values as evidence for the pull request, made from test data only

## 5. Documentation

- [ ] 5.1 Update the section on localization in `docs/arc42/08-cross-cutting-concepts.md`: the server spells out date ranges, full dates and weekday names in mail through the catalog. Verify that links resolve

## 6. Before the pull request

- [ ] 6.1 Name the checks that need real devices as open in `build.md` of the job and later in the pull request: Apple Mail on macOS and iOS, Gmail on the web and on Android, Outlook on Windows and on the web, Thunderbird, a screen reader such as VoiceOver and NVDA, and Windows in contrast mode. Name the rendering checks of 4.2 as open too if the worktree had no services of its own and they could not run
- [ ] 6.2 Write back as the section "Rückschreiben" of `pages/README.md` asks, outside the repository: a section "Stand nach dem Change" in `pages/mails.md` with what was built, what was left out and why, and "PR folgt" in place of the pull request number, what this change hands to another page in that page's brief, and what holds for every page under "Für alle Seiten" in `pages/README.md`
