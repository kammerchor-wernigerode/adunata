# Tasks

## 1. Limits of Roster

- [x] 1.1 In `server/roster/domain/src/member.rs`, replace `MAX_NAME_LENGTH` and `MAX_MAIL_LENGTH` with the public constants `PersonName::MAX_LENGTH` and `MailAddress::MAX_LENGTH`. Verify that the existing tests of `roster_domain` pass unchanged.

## 2. Check of the configuration

- [x] 2.1 In `server/src/configuration.rs`, add `Problem::TooLong` with the setting and the limit and the message from design.md. Let `load_first_organizer` use `PersonName::new` and `MailAddress::new` and map each `Refusal` as the table in design.md says. Verify that the existing tests `first_organizer_*` and `malformed_optional_settings` pass unchanged.
- [x] 2.2 Add a regression test in `server/src/configuration.rs` that sets a name of 101 characters, once as first and once as last name, without the public base URL. It expects `Problem::TooLong` for that setting next to the missing URL, and a message that holds the setting and the limit but not the name. Verify that it fails on an assertion while `load_first_organizer` checks only control characters.
- [x] 2.3 Add tests for the accepted edge of 100 times "ü" with spaces around it in both names, for a mail address of 255 characters that `lettre` accepts and for one of 254 characters. The part before the at sign has at most 64 characters and each label of the domain at most 63. Verify that the test with 255 characters fails without the rule of Roster.
- [x] 2.4 Extend the test `first_organizer_names_without_mail` with a name of 101 characters. Verify that it passes.
- [x] 2.5 Remove `holds_control_character` from the exports of `roster_domain` and `roster_application`. Verify that `grep -rn holds_control_character server/src server/roster/application` prints nothing and the workspace builds without a warning.

## 3. Documentation

- [x] 3.1 In `docs/operating/configuration.md`, add the limit of 254 characters to the row of `organizer-mail`, say there that Adunata also refuses an address to which mail delivery cannot send, and add the limit of 100 characters to the rows of both names. In `docs/operating/installation.md`, section "First organizer", say that Adunata checks the mail address and the names at every start while the address is set, so a value that is too long also stops it. Verify that both files name the rules of the delta spec.
- [x] 3.2 In `docs/arc42/08-cross-cutting-concepts.md`, section "Configuration", add the concept from design.md without the numbers and let the paragraph on the text fields of the HTTP API link to it. Verify that `python3 dev/markdown_links.py` prints nothing.
