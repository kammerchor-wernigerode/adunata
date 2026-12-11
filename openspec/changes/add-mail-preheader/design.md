## Context

`mail::enqueue` in `server/src/mail.rs` puts the HTML part of every mail into the frame with `framed` and stores the framed document in `mail_outbox`. `framed` writes `<body style="...">` and directly after it the table `page`. The struct `Mail` has no field for a preheader. `invitation_mail` and `cancellation_mail` in `server/src/invitations.rs` and `sign_in_mail` in `server/src/access.rs` build the four mails. The function `request` in `server/src/invitations.rs` already tells apart a begun gathering, a passed deadline and every other invitation.

## Goals / Non-Goals

**Goals:**
- Every mail carries a short hidden preheader in the language of the recipient that adds a fact to the subject.
- A future mail gets a preheader because `Mail` requires one.

**Non-Goals:**
- The line "Part of" from #211 and the preheaders of the project mails from #216, #218 and #219.
- New subjects or body texts for today's mails.
- A preheader for mails already queued.

## Decisions

### Preheader as a required field of `Mail`

`Mail` gains `pub preheader: String`, not an `Option`. `framed` takes it as a parameter and writes it, escaped with `escape_html`, as the first element after `<body ...>`. A required field makes the compiler reject a mail builder that forgets it. Not significant for the architecture, because an operator and a running instance notice only the content of the mail.

### Markup of the hidden element

The preheader is `<div style="display:none; mso-hide:all;">{preheader}</div>`, as intake settled. It carries no further properties such as a height of 0 or `overflow:hidden`, and no invisible filler characters follow it. A mail client may therefore show body text after a short preheader. Screen readers skip an element with `display:none`. Not significant, same reason as above.

### Texts and catalog keys

Each text is a catalog entry of its own, named after the existing pattern `<mail>-mail-<part>`:

|Key|English|German|
|-|-|-|
|`invitation-mail-preheader`|Tell us whether and when you come.|Sag uns, ob und wann du kommst.|
|`invitation-mail-preheader-deadline-passed`|The deadline has passed. You can still decline.|Die Frist ist abgelaufen. Absagen kannst du noch.|
|`invitation-mail-preheader-begun`|The gathering has begun. Responses are closed.|Das Treffen hat begonnen. Antworten geht nicht mehr.|
|`reminder-mail-preheader`|We have no answer from you yet.|Von dir ist noch keine Antwort eingegangen.|
|`cancellation-mail-preheader`|The gathering does not take place. There is nothing more for you to do.|Das Treffen findet nicht statt. Du musst nichts weiter tun.|
|`sign-in-mail-preheader`|The link works for one hour and only once.|Der Link gilt eine Stunde und funktioniert einmal.|

The texts come from the issue as decided. The invitation picks its key in the order of `request`: a begun gathering, then a passed deadline, then every other case. A resend builds an invitation and takes the same key. The reminder has one text with or without a deadline. The sign-in mail has one text with or without the name of the ensemble. Not significant, because texts are content.

### Plain text part unchanged

The plain text part carries no preheader. "Plain text and HTML" in `mail-delivery` names the preheader as the one hidden part only the HTML part carries. The texts of the issue may repeat a sentence of the visible body. The invitation asks "tell us whether and when you come.", and the reminder says "We have no answer from you yet." in both of its body texts. The issue decided these texts and rules out new body texts, so the plain text part may hold the words of the preheader as often as the visible HTML content does, and never more often. Not significant, because the visible content of both parts stays the same.

### "Name of the ensemble in mail" unchanged

The preheader is hidden and stands before the cell `gutter`, so the HTML part still shows nothing above the surface without the name. The test `frame_without_a_name_holds_nothing_above_the_surface` keeps checking the text between `gutter` and `surface`. Not significant.

## arc42

The mail section of `docs/arc42/08-cross-cutting-concepts.md` says that both parts carry the same content. It now says the same visible content, which leaves room for the hidden preheader. The preheader itself stays a fact of the spec `mail-delivery`, which section 1 of arc42 links. No decision record is drafted.

## Risks / Trade-offs

- [A mail client ignores `display:none`] → The preheader then shows as a line above the letterhead. Intake accepted this and ruled out further properties.
- [A short preheader lets body text follow in the preview] → Accepted by intake, no filler characters.
