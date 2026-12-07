## Why

An organizer can invite a member or resend an invitation after a gathering has begun. The mail then asks the member to respond, but the personal link shows no form from that moment, so the member cannot do what the mail asks.

## What Changes

- An invitation mail composed once the gathering has begun carries a sentence of its own after the greeting, in German and English, in the text part and the HTML part. It says that the member can no longer respond through the link and should speak with the people who plan the gathering.
- That sentence wins over the sentence for a passed deadline.
- The button of such a mail reads "Treffen ansehen" / "View gathering" and still leads to the personal link.
- Invitation mails composed before the gathering has begun and the reminder mail stay as they are. Inviting and resending stay possible until the gathering has ended.

## Capabilities

### New Capabilities

### Modified Capabilities
- `invitations`: the HTML part of the invitation mail and the last day to answer in mails get the case of a begun gathering.

## Impact

- `server/src/invitations.rs`: the choice of the sentence after the greeting and of the button label.
- `server/locales/de.ftl` and `server/locales/en.ftl`: two new messages each.
- Tests of the invitation mail in `server/src/invitations.rs`.
