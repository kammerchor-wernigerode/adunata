## Context

`request` in `server/src/invitations.rs` chooses the sentence after the greeting from the kind of mail and the deadline. `invitation_mail` always takes the label `invitation-mail-button`. `Gathering` already carries `begun`, which is true once the first day has started in the time zone of the instance. The reminder mail never meets a begun gathering, because Adunata refuses reminders from that moment.

## Goals / Non-Goals

**Goals:**
- An invitation mail composed once the gathering has begun asks for no response and labels its button neutrally.

**Non-Goals:**
- A limit for reminders, the page behind the personal link and the sentence about the calendar file.

## Decisions

- **Begun wins over a passed deadline.** A begun gathering refuses a decline too, so the deadline sentence would promise what the link refuses. Taken from the issue.
- **Approved wording, word for word.** German: "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen." English: "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering." The author approved both in the issue.
- **Neutral button label.** "Treffen ansehen" / "View gathering" for these mails only, approved by the author. The target stays the personal link.
- **Inviting and resending stay possible after the first day**, because an organizer may add a member who joins late. Taken from the issue.
- **The calendar sentence stays.** No wording for a begun gathering is approved, so it is left for a separate issue.
- **New Fluent messages** `invitation-mail-begun` and `invitation-mail-button-begun` next to the existing ones, chosen in `request` and `invitation_mail` from `gathering.begun`. Alternative: one Fluent message with a selector. Two plain messages match how the deadline sentence is done today.

None of these decisions is architecturally significant as ADR 0001 defines it, because each only changes the text of a mail and leaves the structure, operation and configuration of an instance untouched. The change drafts no record.

## arc42

No section of `docs/arc42/` changes. The documentation does not describe the texts of mails, and the change adds no building block, runtime flow or concept.

## Risks / Trade-offs

- [The calendar sentence still says "Damit hast du noch nicht geantwortet." in a begun mail] → Accepted, a separate issue can change it.
