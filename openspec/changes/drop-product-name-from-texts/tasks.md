# Tasks

## 1. Catalogs and general texts

- [x] 1.1 Search `server/locales/`, `client/src/`, `client/index.html` and the code that builds mails for "Adunata" again. Give every text that people read and that the table of issue #838 does not list a wording without the name. Verify that only the texts of the table, `product-name`, the title in `client/index.html` and the exceptions in design.md remain
- [x] 1.2 Put the wording of the table into `server/locales/en.ftl` and `server/locales/de.ftl`, in both plural forms of `member-links-text`. Verify with a new test next to `no_text_exclaims` in `server/src/localization.rs` that fails for every line with "Adunata" except `product-name`
- [x] 1.3 Put the wording of the table into `client/src/l10n/CatalogUnavailable.tsx`. Verify with the test of the notice in `client/src/l10n/LocalizationProvider.integration.test.tsx`
- [x] 1.4 Adapt the tests under `client/src/` and `client/e2e/` that hold an old text, also those that assert its absence. Verify that a search for the old texts in `client/src/` and `client/e2e/` finds nothing and that the tests of the header and the browser tab still expect "Adunata"
- [x] 1.5 Correct `docs/operating/installation.md`. The passage about the request limit quotes `error-unexpected` in both languages. The passage about `services.adunata.ensemble.name` says that the name shows in the header and the browser tab in place of "Adunata", and in mails. The description of that option in `nix/module.nix` and the one of `ensembleName` in `server/src/legal.rs` say the same. Regenerate `client/openapi.json` and `client/src/api/generated/` after the latter. Verify that `python3 dev/markdown_links.py` prints nothing and that no other page under `docs/` quotes an old text

## 2. Mails

- [x] 2.1 Let `sign_in_mail.rs` choose by the name of the ensemble only for the subject, use `sign-in-mail-subject` as the heading and remove `sign-in-mail-heading-ensemble`, `sign-in-mail-body-ensemble` and `sign-in-mail-button-ensemble` from both catalogs. Verify with the tests in `server/src/access.rs` that both mails have the same heading, sentence and button, that only the subject differs by the name and that the mail without a name holds no "Adunata"
- [x] 2.2 Let `reply_variant` in `letters.rs` choose only by the contact mail address and remove `reminder-mail-reply-button-ensemble` and `reminder-mail-reply-link-ensemble` from both catalogs. Verify with the tests in `server/src/invitations.rs` and `server/src/project_links.rs` that a reminder of a gathering, a reminder of a project and "Invite again" without a name and without a contact mail address hold the new reply lines and no "Adunata" as a name of the product, and that the lines with a contact mail address stay
- [x] 2.3 Verify that a search for keys that end in `-ensemble` in `server/locales/` finds only `sign-in-mail-subject-ensemble` and `settings-table-ensemble`

## Workflow follow-up

- Archive `keep-project-shortlist`, `correct-edge-cases-of-line-up-mails` and `send-invitations-from-shortlist` before this change, as design.md says.
