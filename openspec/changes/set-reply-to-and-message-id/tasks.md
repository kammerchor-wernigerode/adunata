# Tasks

## 1. Message-ID

- [x] 1.1 Give `Message` in `server/delivery/domain/src/message.rs` a method that returns its identifier from id and `queued_at` in microseconds. Verify with a unit test that the identifier stays the same after a failed attempt and differs for two messages that differ only in the id and for two that differ only in `queued_at`.
- [x] 1.2 Pass the identifier through the port `Mailer::send` and set `Message-ID` with the domain of the sender in `SmtpMailer`. Adapt `deliver_next_message` and the mock in `server/delivery/application/src/testing.rs`. Verify with integration tests in `server/src/delivery.rs` against Mailpit that a delivered mail has exactly one `Message-ID` that ends with `@example.org>` and that two mails queued in one transaction have different ones.
- [x] 1.3 Verify with an integration test in `server/src/delivery.rs` that a mail delivered a second time, after the test resets its row in the outbox to waiting with its content, carries the same `Message-ID` in both copies.

## 2. Reply-To

- [x] 2.1 Add `reply_to` to `SmtpMailer`, take the contact mail address in `Delivery::new` and pass it from `server/src/main.rs`. Verify with integration tests in `server/src/delivery.rs` that a mail carries `Reply-To` with the address when it is set, that a confined mail carries it next to `X-Original-To` and that a mail has no `Reply-To` when it is not set.
- [x] 2.2 Say in the row of `ADNT_CONTACT_MAIL` in `docs/operating/configuration.md` that answers to a mail of Adunata go to this address, and keep the sentence about the page of an invalid personal link. Name both uses in the description of `contact.mail` in `nix/module.nix` too. Verify by reading both texts.
- [x] 2.3 Describe both headers in the concept mail delivery in `docs/arc42/08-cross-cutting-concepts.md`, as `design.md` says under "Affected sections of arc42". Verify that `python3 dev/markdown_links.py` prints nothing.
- [x] 2.4 Send a contact mail address with an international domain in its ASCII form and refuse one with characters outside ASCII before the at sign in `load_contact_mail` in `server/src/configuration.rs`. Verify with an integration test in `server/src/delivery.rs` that `Reply-To` holds the ASCII form and with unit tests in `server/src/configuration.rs` that the configuration keeps the international domain as written and refuses the other address.
- [x] 2.5 Advise in the row of `ADNT_CONTACT_MAIL` in `docs/operating/configuration.md` an address that only organizers read, with the reason, and name the refused addresses. Verify by reading the row.
- [x] 2.6 Convert the domain with the crate `idna` as `lettre` does. Verify with a unit test in `server/src/configuration.rs` that `orga@bücher.123` is accepted and that `orga@bücher%41.example` keeps its `%41` in the ASCII form.
- [x] 2.7 Name the readers and the refused addresses in the description of `contact.mail` in `nix/module.nix` too. Say in the concept mail delivery that Delivery takes the address at start-up, that `Reply-To` carries the ASCII form and why the `Message-ID` keeps the domain of the sender as written. Verify by reading both texts.
- [x] 2.8 Keep the conversion of the domain in `server/src/configuration.rs`, so that this module and `server/src/delivery.rs` do not import each other. Verify that `server/src/configuration.rs` imports nothing from `delivery`.

## 3. Reply lines

- [x] 3.1 Add `reminder-mail-reply-button-contact` and `reminder-mail-reply-link-contact` to `server/locales/en.ftl` and `server/locales/de.ftl` with the texts from `design.md`. Verify that the tests of the catalogs pass.
- [x] 3.2 Add the contact mail address to `Settings` in `server/src/participation.rs`, fill it in `server/src/api.rs` and in `participation_of` in `server/src/main.rs`, and let `Letters` pick the reply line by contact mail address, then by name of the ensemble. Verify with tests next to the existing ones in `server/src/invitations.rs` and `server/src/project_links.rs` that the reminder of a gathering, the reminder of a project and the mail "Invite again" hold the short line in both parts and both languages, with and without the name of the ensemble, and hold no sentence about a reply that does not arrive. The existing tests without a contact mail address pass with the same expected texts, apart from task 3.3.
- [x] 3.3 Say "Button" instead of "Knopf" in `server/locales/de.ftl` and `site/src/pages/index.astro`, and in the tests and specs of this change that quote the texts. Verify that `git grep Knopf` finds only the archive, the text of the capabilities that this change replaces and the sentences of this change about the word itself.
