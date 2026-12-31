# Proposal

## Why

Interface texts and mails name "Adunata". People who use an instance know their ensemble and not the software behind it, so the name says nothing to them. Issue #838 holds the approved wording.

## What Changes

- 19 texts per language and the notice for missing catalogs lose the product name and get the wording of the issue.
- A sign-in mail and a reminder mail read the same with and without the name of the ensemble. The name of the ensemble still stands above the content and in the subject of the sign-in mail.
- The variants of mail texts that exist only to avoid the product name go, and so does the choice between them.
- A new requirement says that no interface text and no mail names the product. The header and the browser tab of an instance without the name of an ensemble keep it. So do the title of the entry page before the client sets one and the `PRODID` of a calendar file, which are no texts of the catalogs. The third-party notices and the title inside the file of the icon keep it too, because they are no texts of an interface.
- Requirements that quote a changed text quote the new wording. Nothing else about them changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `localization`: gains the rule about the name of the product. The message for a language that does not load gets its new wording.
- `mail-delivery`: subject, heading, sentence and button of the sign-in mail and the reply lines of the reminder no longer depend on the name of the ensemble, apart from the name in the subject.
- `organizer-access`: the content of the sign-in mail and quoted failure texts.
- `invitations`: the reply lines of the reminder mail and quoted failure texts.
- `projects`: the reply sentences of "Invite again", of the reminder and of "Notify line-up" and quoted failure texts.
- `user-interface`: the wording of the general failure texts.
- `ensemble-sections`: the hint about the order of sections and a quoted failure text.
- `gatherings`: the message for an unknown time zone and quoted failure texts.
- `instance-settings`: the questions about a shorter period and a quoted failure text.
- `member-data-export`: the texts next to the export.
- `member-roster`: the dialog before links stop and quoted failure texts.
- `responses`: the notice about personal data and quoted failure texts.

## Impact

- `server/locales/en.ftl` and `server/locales/de.ftl`
- `client/src/l10n/CatalogUnavailable.tsx`
- `server/access/adapters/src/sign_in_mail.rs` and `server/participation/adapters/src/letters.rs`
- Tests of server and client and `client/e2e/` that hold the old texts
- `docs/operating/installation.md`, which quotes a changed text and says where the name of the ensemble replaces "Adunata"
- The description of `services.adunata.ensemble.name` in `nix/module.nix`, which says the same
- The description of `ensembleName` in `server/src/legal.rs`, which says the same, with `client/openapi.json` and the code under `client/src/api/generated/` that follow from it
- No change to the behaviour of the API, the database, settings or dependencies
