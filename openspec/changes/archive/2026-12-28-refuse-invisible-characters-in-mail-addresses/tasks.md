# Tasks

## 1. Rule of the server

- [x] 1.1 Add `holds_invisible_character` with the table of design.md to `server/roster/domain/src/text.rs`, join it with the rule for the part before the at sign in `holds_character_refused_in_mail_address`, call that in `MailAddress::new` and export it through `roster_domain` and `roster_application`. Verify with unit tests that cover a character of each class, visible letters outside ASCII and an invisible character before the address, before the at sign, inside the domain and at the end, and that `„ada@example.org` and `…ada@example.org` are refused
- [x] 1.2 Extend the tests of `mail_address` in `server/roster/adapters/src/members.rs` with the characters of the issue at the four positions and with `ädä@exämple.org`. Move `"ada lovelace"@example.org` from the accepted addresses to the refused ones. Verify with `cargo test -p roster-adapters`
- [x] 1.3 Add a test in `server/src/members.rs` that a changed address with U+200B gets status 422 with the code `invalid` at `mail` and keeps the old address
- [x] 1.4 Describe the rule under Validation and error handling in `docs/arc42/08-cross-cutting-concepts.md` and verify that `python3 dev/markdown_links.py` prints nothing

## 2. Configuration and command line

- [x] 2.1 Add `mail_address` to `server/src/configuration.rs` and use it for the contact mail address and the address that confines mail. Check the address of the parsed sender by the same rule. Verify with tests that each of the four settings refuses U+200B at the four positions, that a sender with a display name with a space stays accepted, that a space or a tab after the at sign of the sender is refused and that letters outside ASCII stay accepted
- [x] 2.2 Use the same function for the argument in `server/src/main.rs` and verify with a test that it refuses U+200B at the four positions and accepts `ädä@exämple.org`
- [x] 2.3 Verify with a test in `server/src/settings.rs` that the route refuses `contact.mail` with U+200B in the domain and with a test in `server/src/config_command.rs` that the command refuses U+FEFF at the end
- [x] 2.4 Update the section Configuration in `docs/arc42/08-cross-cutting-concepts.md` and say once below the table of settings in `docs/operating/configuration.md` that Adunata refuses a mail address with an invisible character, such as a zero width space from a copied text. Verify that `python3 dev/markdown_links.py` prints nothing

## 3. Stored contact mail address

- [x] 3.1 Add the migration `server/migrations/0029_remove_invisible_characters_from_contact_mail.sql` as design.md describes, end the support of older releases in it and change the pair in `each_new_migration_decides_which_releases_still_run` to 29 and 29. Verify with a test that the migrations create no temporary schema
- [x] 3.2 Add a case to the tests in `server/src/database.rs` that migrate a seeded database. It covers the scenarios of "Stored contact mail address with an invisible character", each with a check that the new release accepts the result

## 4. Client

- [x] 4.1 Add `holdsInvisibleCharacter` and `holdsCharacterRefusedInMailAddress` to `client/src/lib/`, move `trimmed` there from `ProjectForm.tsx` and use it in both places. Verify with a unit test of the same characters as in task 1.1
- [x] 4.2 Refuse an invisible character and a sign outside ASCII before the at sign in the mail address in `MemberForm.tsx` before the request and verify with tests in `members.integration.test.tsx` for the scenarios of "Check of the mail address in the form of a member"
- [x] 4.3 Refuse it for `contactMail` in `settingValues.ts` and verify with cases in `settingValues.test.ts` for an invisible character in the domain, before the at sign and at the end
- [x] 4.4 Check the address in `RequestSignIn.tsx` as design.md describes and verify with tests in `sign-in.integration.test.tsx` for the scenarios of "Check of the address in the request for a sign-in link". The existing tests of the page still pass

## 5. Dependency

- [x] 5.1 Run `cargo update -p email_address --precise 0.2.10` in `server/` and verify that `server/Cargo.lock` names 0.2.10 and that the tests of groups 1 and 2 pass
- [x] 5.2 Remove the entry for `email_address` with its key `ignore` from the cargo block of `.github/dependabot.yml` and the paragraph about it from `docs/maintenance/dependency-updates.md`. Verify that `grep -rn email_address .github docs` prints nothing
