## Context

The header (`client/src/components/RootLayout.tsx`) and the browser tab (`client/src/components/PageTitle.tsx`) read the catalog text `product-name`. Every mail passes through `framed` in `server/src/mail.rs`. Only the sign-in mail (`server/src/access.rs`) and the reply lines of the reminder (`server/src/invitations.rs`) name "Adunata" in their texts. The optional setting `contact.mail` in `server/src/configuration.rs` is the pattern for an optional setting that reaches the client through `GET /api/legal-links` (`server/src/legal.rs`), which `LegalFooter.tsx` already loads on every page.

The layout follows the prototype of the redesign for this issue, variant B "head above the card". Its texts are German, and the English texts here translate them.

## Goals / Non-Goals

**Goals:** one optional setting, the name in header, tab and all four mails, and no visible change without the setting.

**Non-Goals:** a logo or colours of the ensemble, a contact (#130), a name per gathering, a setting that overrides `mail.sender`, a change of `error-page-text`, `overview-download-notice` or `sections-hint`.

## Decisions

### Setting `ensemble.name`, variable `ADNT_ENSEMBLE_NAME`
A table of its own, like `contact.mail`, as intake decided. The variable follows the rule of names. Not architecturally significant: an operator notices a new optional setting, but it follows the existing configuration concept without changing it, and the operating documentation is its home.

### Longest name 60 characters, no control characters
60 characters hold the long name of the prototype (38) with room and still fit in the subject of the sign-in mail. A control character such as a line break could break the subject header of a mail, so Adunata refuses it at start like every other invalid setting. Spaces at both ends are trimmed. Counting is by Unicode scalar values (`chars()`).

### Name reaches the client through `GET /api/legal-links`
The route already carries the public, instance-wide values that every page needs, needs no session and is loaded by the footer on every page. A new field `ensembleName` avoids a second request. The name is public anyway, since every mail and page shows it.

### No name flashes before the route answers
While `legal-links` loads, header and tab show no product name, so a page never shows "Adunata" and then switches to the ensemble. Once it answered, they show the name or `product-name`. If the request fails, they show `product-name`.

### Two forms of the changed texts
The catalogs keep the current texts for the case without the setting and get new keys for the case with it: `sign-in-mail-subject-ensemble` (with `$ensemble`), `sign-in-mail-heading-ensemble`, `sign-in-mail-body-ensemble`, `sign-in-mail-button-ensemble`, `reminder-mail-reply-button-ensemble`, `reminder-mail-reply-link-ensemble`. A select inside one message would hide the two forms from translators.

### Head above the card in the frame
`framed` takes the optional name and puts a paragraph with the class `letterhead` above the surface inside the gutter cell, with the inline styles, the dark rule and the narrow rule of the prototype. All four mails get it through the frame, so no mail builds it on its own. The plain text part starts with the name in the same place where the text is assembled, which is the builder of each mail, or `enqueue` if all four share it.

### Heading of the sign-in mail
Today the heading repeats the subject. With the name, the heading is "Your sign-in link" without the name, as the prototype draws, because the name already stands above the card.

### Plain text and English texts
The prototype draws neither. Intake decided that the plain text part starts with the name on a line of its own and that the English texts translate the German ones of the prototype.

## arc42

- `docs/arc42/` needs no change. The setting follows the configuration concept, and the mail concept in section 8 describes no frame contents.

## Risks / Trade-offs

- The name is operator text in HTML and in a mail header → escaped in HTML with `escape_html`, control characters refused at start, and a scenario covers both.
- A very long name makes the subject long → the limit of 60 characters bounds it.
- `mail.sender` and the name may disagree → the documentation tells the operator to put the name in the sender too, and no setting overrides it, as the issue decided.
