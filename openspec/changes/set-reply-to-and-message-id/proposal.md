# Proposal

## Why

A member who answers a mail of Adunata writes to the sender address, a mailbox that perhaps nobody reads. The mails also carry no `Message-ID` of their own, so they depend on the mail server to add one, and a spam filter may rate a mail without it lower.

## What Changes

- Every mail carries `Reply-To` with the contact mail address of the instance when `ADNT_CONTACT_MAIL` is set. Without the setting no mail carries the header. The header carries an international domain in its ASCII form.
- Adunata refuses to start when the contact mail address has characters outside ASCII before the at sign, because a mail server may refuse a mail with such a header.
- Every mail carries a `Message-ID` under the domain of the sender address. It is unique for each mail and stays the same when Adunata sends a mail again.
- With a contact mail address the reply lines of the reminders and of the mail "Invite again" read only "Answer with the button.", in German "Antworte über den Button.", and "Answer through the link.", in German "Antworte über den Link.". The sentence that a reply does not arrive would be wrong then. Without a contact mail address the lines stay as they are.
- The German texts that name a button say "Button" instead of "Knopf": the reply lines, the page that confirms a sign-in and an alternative text of the product site.
- The configuration reference says that answers go to the contact mail address and that only organizers should read it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `mail-delivery`: gains the headers `Reply-To` and `Message-ID` and the reply lines with a contact mail address. The reply lines with the name of the ensemble apply only without a contact mail address.
- `invitations`: the reminder mail says that a reply does not reach Adunata only without a contact mail address.
- `projects`: the reminder of a project and the mail "Invite again" follow the same rule.
- `instance-configuration`: names the second use of the contact mail address and refuses an address with characters outside ASCII before the at sign.

## Impact

- Delivery: `server/delivery/domain/src/message.rs`, the port `Mailer` in `server/delivery/application/src/ports.rs`, its caller `deliver.rs` and the adapter `server/delivery/adapters/src/mailer.rs`
- Participation: `letters.rs`, `invitation_letter.rs` and `project_letter.rs` in `server/participation/adapters/src/`
- Wiring: `server/src/delivery.rs`, `server/src/participation.rs`, `server/src/api.rs`, `server/src/main.rs` and `server/src/configuration.rs`
- Texts: `server/locales/en.ftl`, `server/locales/de.ftl` and `site/src/pages/index.astro`
- Documentation: `docs/operating/configuration.md`, `docs/arc42/08-cross-cutting-concepts.md` and the description of `contact.mail` in `nix/module.nix`
- Dependencies: the binary names the crate `idna` in `server/Cargo.toml`, which `lettre` already brings in
- No change of the database schema, the HTTP API or the client
