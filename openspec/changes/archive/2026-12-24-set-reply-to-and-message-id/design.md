# Design

## Context

See `proposal.md` for the motivation. `SmtpMailer` in `server/delivery/adapters/src/mailer.rs` builds each message from a `Letter` and sets `From`, `To`, `Subject` and, under confinement, `X-Original-To`. It knows the sender address, but neither the contact mail address nor which message of the outbox it sends. The contact mail address of `Configuration` reaches only `AppState` and from there `server/src/legal.rs`.

`Letters` in `server/participation/adapters/src/letters.rs` picks the reply line through `ensemble_variant`, which only the reply lines use. Their text is fixed when the mail is queued.

The outbox may send one mail twice, when an attempt ends at the time limit or the process stops before it marks the mail as sent, see [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md).

## Goals / Non-Goals

**Goals:**

- One place sets both headers, so that every mail has them, whichever context sends it.
- The reply lines never contradict `Reply-To`.

**Non-Goals:**

- Receiving or processing answers in Adunata.
- A setting of its own for the address of answers, a name next to that address or other headers such as `Auto-Submitted`.
- A new text for mails that have no reply line today, such as the invitation or the sign-in mail.

## Decisions

### The mailer sets `Reply-To` at delivery

`SmtpMailer` gets a field `reply_to: Option<Address>` next to `sender` and `confine_to`. `Delivery::new` fills it with the contact mail address from the configuration. The header carries the bare address without a name. It does not depend on confinement.

`Delivery::new` turns a domain with characters outside ASCII into its ASCII form with `domain_to_ascii` of the crate `idna`, the function with which `lettre` checks such a domain. So every domain that `lettre` accepts has an ASCII form, and only the part before the at sign can make Adunata refuse a valid address. The crate `url` does not fit, because it reads the domain as the host of a web address. It refuses `bücher.123` and decodes `%41` to another domain. `lettre` writes `Reply-To` unchanged and asks the mail server for SMTPUTF8 only when an address of the envelope needs it. A strict server could then refuse every mail because of the contact mail address alone. The page of an invalid personal link keeps the address as the operator wrote it. A part before the at sign with characters outside ASCII has no ASCII form, so Adunata refuses such an address at start-up. Without the header, answers would go to the sender and the operator would not notice. The conversion lives in `server/src/configuration.rs`, which checks the address with it at start-up. `server/src/delivery.rs` already imports that module, so the two modules do not import each other.

The outbox does not store the address with the message. That would need a column and a migration, and a mail that waits would keep an address the operator has already replaced.

No record is needed, because the concept [mail delivery](../../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery) in section 8 holds the subject.

### The `Message-ID` comes from the message of the outbox

`Message` in the domain of Delivery gets a method that returns its identifier as text, the id in the outbox and `queued_at` in microseconds since the Unix epoch, joined by a dot. The port `Mailer::send` takes this text next to the letter. The adapter adds the domain of the sender and sets `<{identifier}@{domain}>` as a header that `lettre` writes unchanged. The method `message_id` of `lettre` does not fit, because it encodes a domain with characters outside ASCII as an encoded word, which is no valid domain in a `Message-ID`. The header `From` writes such a domain unchanged too. The envelope holds the same address, so `lettre` sends such a mail only to a mail server that supports SMTPUTF8, and the ASCII form in the `Message-ID` alone would gain nothing.

The value is the same for each attempt, so a mail program or server can recognise the second copy of a mail. The id tells apart the mails that one transaction queues at the same instant. The time tells apart instances that share a sender domain and a database that starts again at id 1.

Two other values do not fit.

- The value that `lettre` generates without an argument ends in the host name of the machine and changes with each attempt.
- A random value in a column of its own needs a migration and gains nothing over the two values the outbox already holds.

No record is needed, because the concept mail delivery in section 8 holds the subject. ADR 0006 stays as it is, since a mail may still go out twice.

### A contact mail address decides the reply line before the name of the ensemble

The author of the issue chose to drop the second sentence when a contact mail address is set. The catalogs gain `reminder-mail-reply-button-contact`, "Answer with the button.", in German "Antworte über den Button.", and `reminder-mail-reply-link-contact`, "Answer through the link.", in German "Antworte über den Link.".

`Settings` in `server/src/participation.rs` gets the contact mail address and `Letters` a flag that says whether there is one. `ensemble_variant` becomes a method for the reply line that picks the variant `-contact` first, then `-ensemble`, then the plain message. All three callers use it already, so the reminder of a gathering, the reminder of a project and the mail "Invite again" change together. "Invite again" is no reminder by name, but it holds the same line, which would be just as wrong there.

The code does not cut the second sentence off the existing texts, because a translation may not consist of two sentences.

The German texts say "Button" instead of "Knopf", because "Knopf" is uncommon in a German interface. This covers the two existing reply lines, the text of the page that confirms a sign-in and one alternative text of the product site.

No record is needed, because this is behavior and lives in the specs.

### Affected sections of arc42

Section 8, concept mail delivery: Delivery sets the address for answers and the `Message-ID` of every mail, `Reply-To` carries an international domain in its ASCII form, and the `Message-ID` stays the same for each attempt, with the reasons above in short form. No other section changes, because no building block or interface is added and the crate `idna` already comes with `lettre`.

## Risks / Trade-offs

- [The contact mail address reaches every recipient] → The setting is already public on the page of an invalid link, and the configuration reference names the new use.
- [An answer can quote a personal link, which works without a password, and reaches everyone who reads the contact mail address] → The configuration reference advises an address that only organizers read.
- [An instance whose contact mail address has characters outside ASCII before the at sign no longer starts after the update] → Accepted. The message at start-up names the setting and what it expects.
- [A mail that waits while the operator sets or removes the contact mail address has the old reply line and the new header] → Accepted. It concerns only mails that wait during a restart, and the member can still answer with the button.
- [The `Message-ID` shows the running number of the mail in the outbox and the time it was queued] → Accepted. The number says roughly how many mails the instance has sent and names no person. The header `Date` shows almost the same time.
