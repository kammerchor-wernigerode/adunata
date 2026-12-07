## Why

An invitation sent once a gathering has begun says that the personal link takes no response anymore. The same mail then ends with "That does not answer the invitation yet.", in German "Damit hast du noch nicht geantwortet." The member reads that an answer is still due and that no answer is possible.

## What Changes

- An invitation mail, first or resent, composed once the gathering has begun keeps "The attached file adds the gathering to your calendar.", in German "Die angehängte Datei trägt das Treffen in deinen Kalender ein.", and drops the sentence about the answer.
- The plain text part and the HTML part say the same, in German and in English. The sentence keeps its place and its muted style.
- An invitation sent before the gathering begins and the reminder mail keep both sentences word for word.
- The catalogs get a key `invitation-mail-calendar-begun` next to `invitation-mail-calendar`.

## Capabilities

### New Capabilities

### Modified Capabilities
- `invitations`: the requirements "Calendar file with invitation and reminder" and "Sentence about the calendar file in the mail" get the exception for a begun gathering.

## Impact

- `server/locales/en.ftl` and `server/locales/de.ftl`: one new key each.
- `server/src/invitations.rs`: `invitation_mail` picks the key with the condition `button_label` already uses, and its unit tests.
- The reminder mail and the cancellation mail stay unchanged.
