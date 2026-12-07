## Context

`invitation_mail` in `server/src/invitations.rs` builds the invitation and the reminder mail. It already switches two texts once the gathering has begun, for an invitation only: `request` picks `invitation-mail-begun` and `button_label` picks `invitation-mail-button-begun`. The calendar sentence comes from `invitation-mail-calendar`, which holds both sentences, and ignores `gathering.begun`. Adunata refuses a reminder once the gathering has begun, so only the invitation reaches the begun case.

## Goals / Non-Goals

**Goals:**
- A begun invitation holds only the sentence about the calendar file, in both parts and both languages.

**Non-Goals:**
- Any change to the reminder mail or the cancellation mail.
- Any change to the texts of an invitation before the gathering begins.

## Decisions

- **Second key for the begun case.** The catalogs get `invitation-mail-calendar-begun` with the first sentence alone, and `invitation-mail-calendar` stays as it is. A small function next to `button_label` picks the key on `kind == MailKind::Invitation && gathering.begun`. This follows the pattern of the two other `-begun` keys. Splitting the text into two keys would make the HTML part join two sentences in one paragraph and change more code for the same result. Not architecturally significant, because an operator or a running instance notices only a changed mail text.
- **Same condition as the button.** A resent invitation counts as an invitation, as for the button and the request. Settled by the issue.
- **Keep the place and style.** The sentence stays after the description, or after the separator without one, in muted text. Settled by the issue.

## arc42

No section of `docs/arc42/` changes, because it describes no mail text.

## Risks / Trade-offs

- The first sentence lives twice in each catalog. A later edit has to touch both keys. Accepted, because it keeps the code a key choice like its neighbours.
