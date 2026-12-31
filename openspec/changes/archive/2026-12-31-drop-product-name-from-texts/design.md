# Design

## Context

See proposal.md for the motivation. Both catalogs in `server/locales/` hold the texts for client and mail. Only the notice in `client/src/l10n/CatalogUnavailable.tsx` lives outside them, because it shows when no catalog loads.

Two places choose a mail text by the name of the ensemble. `SignInMails::message` in `server/access/adapters/src/sign_in_mail.rs` appends `-ensemble` to the keys of subject, heading, sentence and button. `reply_variant` in `server/participation/adapters/src/letters.rs` appends `-contact` with a contact mail address, `-ensemble` with a name and nothing otherwise. `invitation_letter.rs` and `project_letter.rs` call it.

A search of both catalogs, the client and the mail code found the texts of the issue and no further mention.

## Goals / Non-Goals

**Goals:**

- One text for each purpose in a mail, whether or not the instance has a name.
- A check that fails when a new text names the product.

**Non-Goals:**

- The sender that the operator configures, logs and configuration errors, the calendar `PRODID` and the product site stay. API descriptions that name the product stay too.
- `product-name` and the title in `client/index.html` stay. The requirement in `localization` names this title and the `PRODID` as exceptions.
- The first line of `/licenses.txt` and the title in `client/public/favicon.svg` stay. The notices name the software they belong to, and the icon belongs to the product. A scenario of the requirement says that neither is a text of an interface.
- No new wording beyond the table of the issue, and no renamed keys.

## Decisions

### The wording of the issue is final

The table of issue #838 is approved and used as written. Each "…" stands for the unchanged rest of the text. Both plural forms of `member-links-text` change alike. A further mention of "Adunata" that appears before the build gets a wording in the same way, without the name and with the same meaning.

### The plain keys stay and the variants go

`sign-in-mail-body`, `sign-in-mail-button`, `reminder-mail-reply-button` and `reminder-mail-reply-link` take the new wording, which equals that of their `-ensemble` variants. These four variants go. `sign-in-mail-heading-ensemble` goes too, because `sign-in-mail-subject` now holds the same words and serves as the heading in both cases. Only `sign-in-mail-subject-ensemble` stays, because it adds the name of the ensemble. The alternative, keeping equal texts under two keys, would let them drift apart.

`reply_variant` then chooses only between the text with and without a contact mail address.

### The rule lives in `localization`

`localization` already holds the rules for the wording of all texts, in the client and in mail. `user-interface` covers only pages and `mail-delivery` only mails, so either would hold half of the rule.

### A test of the catalogs holds the rule

`server/src/localization.rs` already checks both catalogs for exclamation marks with `no_text_exclaims`. A test next to it fails for a line with "Adunata" other than `product-name`. The notice outside the catalogs has its own test in `client/src/l10n/LocalizationProvider.integration.test.tsx`.

### Requirements with equal content merge

Three requirements of `mail-delivery` applied only to an instance with a name. They now apply to every instance and get names that say so. The counterparts for the other case go. Scenarios keep their names where the validation needs them.

### Documentation

The operating guide is out of scope as far as it names the product. `docs/operating/installation.md` changes in two sentences all the same, because they would be wrong otherwise. One quotes `error-unexpected`, and one says that the name of the ensemble replaces "Adunata" in mails. The description of `services.adunata.ensemble.name` in `nix/module.nix` says the same and changes too. So does the description of `ensembleName` in the API document, which comes from `server/src/legal.rs`. The document and the client generated from it follow.

No section of arc42 changes. "Localization" and "User interface" in `docs/arc42/08-cross-cutting-concepts.md` describe the catalogs and the name in the header, and both stay true. No decision needs a record, because the wording of texts is no architecture and no existing record changes.

## Risks / Trade-offs

- [The delta builds on `keep-project-shortlist`, which is merged and not archived. It changes "Question about the responses" and adds "Failed load of the section "Shortlisted"" and "Failed save of the shortlist".] → Archive `keep-project-shortlist` first. In the other order the archive refuses this change or brings back the old wording.
- [The delta also builds on `correct-edge-cases-of-line-up-mails`, which is merged and not archived. It changes "Parts of the mail "Notify line-up"" and adds "Reading the line-up again after a failed mail to the line-up" and "Failed mail to the line-up that leaves no recipient".] → Archive `correct-edge-cases-of-line-up-mails` first too, for the same reason.
- [The delta also builds on `send-invitations-from-shortlist`, which is merged and not archived. It adds "Failed send from the shortlist" and "Reading the page again after a failed send from the shortlist".] → Archive `send-invitations-from-shortlist` first too, for the same reason.
- [Many tests hold the old texts, and one that asserts the absence of an old text would pass without checking anything.] → Search for the old wording in positive and negative assertions alike.
- [`docs/operating/` and `nix/` belong to the paths that a person merges.] → The pull request waits for a person. A wrong text for operators would be worse.
