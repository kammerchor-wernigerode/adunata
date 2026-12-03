# Proposal

## Why

A member learns about a gathering from the invitation mail. Today the four mails are paragraphs inside the shared frame, with no heading, no day strip and the link as bare text. The member reads the dates from a sentence and looks for the link inside it. The reminder does not say that a reply by mail never reaches Adunata, and the cancellation does not say that the member has nothing more to do. The redesign gives the mails the structure of the pages about a gathering.

## What Changes

- Invitation, reminder and cancellation open with the place in italics, the title as a heading in the serif font of the device and a day strip with the full date below it, as "Page about one gathering" of `user-interface` asks.
- Invitation and reminder carry the button "Jetzt antworten" with the personal link. The sign-in mail carries "Bei Adunata anmelden" with the sign-in link and a heading. The cancellation mail has no button.
- The button is petrol `#2f4a5a` in the light scheme and `#9cc3d5` in the dark scheme, set by the dark section of the style and never by the width of the screen.
- The day strip shows one cell per day up to 7 days and first day, number of days and last day above that. Every cell has the same width. Its numbers use Georgia at 700. The cancellation strikes each weekday and each number through on its own and gives the strip a dashed edge.
- New and changed sentences in German and English: "Dieser Link ist persönlich.", "Damit hast du noch nicht geantwortet.", "Eine Antwort auf diese Mail kommt bei Adunata nicht an.", "Du musst nichts weiter tun." and the sentence about the device in the sign-in mail. The last day to answer reads "bis einschließlich" like the response page.
- The sentence about the calendar file moves below the description and becomes two sentences.
- The plain text part keeps the same content in text form, with the full link. Calendar attachments, legal links and the structure of the frame stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `invitations`: content and order of the invitation mail and the reminder mail, wording of the last day to answer, place and wording of the sentence about the calendar file.
- `gatherings`: content of the cancellation mail.
- `organizer-access`: content of the sign-in mail.
- `mail-delivery`: button of the HTML part and its colours, and the dark rules that must not repaint it.
- `user-interface`: weight 700 for headings and day strip numbers in mails, and the day strip in a mail that cannot measure its width.

## Impact

- `server/src/mail.rs`: rules in the style element of the frame for the button, the muted text, the strip and the heading. The structure of the frame and its widths stay.
- `server/src/invitations.rs`: `invitation_mail`, `cancellation_mail` and their tests.
- `server/src/access.rs`: `sign_in_mail` and its tests.
- `server/src/localization.rs`: names of weekdays and the full date of a gathering in the language of the member.
- `server/locales/de.ftl` and `server/locales/en.ftl`: changed and new keys.
- `docs/arc42/08-cross-cutting-concepts.md`: the server also spells out weekdays in mail.
- No change to the outbox, delivery, calendar file, database, API or client.
