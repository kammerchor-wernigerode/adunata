# Spec Delta

## MODIFIED Requirements

### Requirement: Request of the mail "Invite again"
The request of the mail "Invite again" SHALL read "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du bei {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst." The sentence before the button SHALL be `project-mail-join` followed by the sentence that the reminder of a gathering chooses. The mail SHALL say "Maybe" and never "tentative".

#### Scenario: Plain text part without the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" to a German-speaking member on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part holds the German form of the request "we are asking once more whether you take part in {name}. Tell us for each gathering below whether you come.", in German "wir fragen dich noch einmal, ob du bei {name} mitwirkst. Sag uns zu jedem Treffen unten, ob du kommst.", and the German forms of `project-mail-join` and `reminder-mail-reply-link`, the full link in place of the button, `---` in place of the rule and not the preheader

### Requirement: Reply sentence of the mail "Invite again"
The HTML part SHALL use `reminder-mail-reply-button`, "Answer with the button. A reply to this mail does not reach Adunata.", and the plain text part SHALL use `reminder-mail-reply-link`, "Answer through the link. A reply to this mail does not reach Adunata.". When the operator set the name of the ensemble, they SHALL use the variants `-ensemble`, "Answer with the button. A reply to this mail does not arrive." and "Answer through the link. A reply to this mail does not arrive.". When the operator set a contact mail address, both parts SHALL instead follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: HTML part with the name of the ensemble
- **WHEN** Adunata sends the mail "Invite again" of Weihnachtsoratorium 2027 to an English-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the HTML part holds the hidden preheader "We are asking once more whether you take part.", the name of the project in the only `h1`, the request "we are asking once more whether you take part in Weihnachtsoratorium 2027. Tell us for each gathering below whether you come.", the sentence "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button. A reply to this mail does not arrive.", the button "Answer now" with `/project#<secret>`, the personal note, an `hr`, the named gatherings and the sentence about the calendar file, and no description of the project

#### Scenario: Reply sentence with a contact mail address
- **WHEN** Adunata sends the mail "Invite again" to an English-speaking member on an instance with a contact mail address
- **THEN** the paragraph before the button reads "If you answer Yes or Maybe for a gathering, you join the line-up. If you do not take part, there is nothing to do. Answer with the button." and the plain text part holds the same sentences with "Answer through the link." at the end

### Requirement: HTML part of the reminder of a project
The HTML part SHALL show top down the hidden preheader, the frame with the name of the ensemble above the card, the name of the project as the only `h1`, the line below it, the greeting, the request, the sentence before the button and the button `invitation-mail-button` with the new link to the project, with spacing as in the mail of a project.

#### Scenario: Order of the HTML part with the name of the ensemble
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming two gatherings to the English-speaking member Mehmet on an instance with the name of the ensemble and without a contact mail address
- **THEN** the HTML part holds, in this order, the hidden preheader, the name of the ensemble, "Weihnachtsoratorium 2027" in the only `h1`, "2 open gatherings", "Hello Mehmet,", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "Answer with the button. A reply to this mail does not arrive." and the button "Answer now" with `/project#<secret>`

### Requirement: Sentence before the button of the reminder of a project
The sentence before the button SHALL be `reminder-mail-reply-button`, or `reminder-mail-reply-button-ensemble` when the operator set the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer with the button.", in German "Antworte über den Button.".

#### Scenario: Without the name of the ensemble
- **WHEN** Adunata sends the reminder on an instance without the name of the ensemble and without a contact mail address
- **THEN** the sentence before the button reads "Answer with the button. A reply to this mail does not reach Adunata."

#### Scenario: With a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the sentence before the button reads "Answer with the button.", in German "Antworte über den Button."

### Requirement: Plain text part of the reminder of a project
The plain text part SHALL follow the order of the HTML part without the preheader, with the full link in place of the button, a line `---` in place of the rule and the blocks of the gatherings of the mail of a project. The sentence before the link SHALL be `reminder-mail-reply-link`, or `reminder-mail-reply-link-ensemble` when the operator set the name of the ensemble. When the operator set a contact mail address, the sentence SHALL instead be "Answer through the link.", in German "Antworte über den Link.". The name of the ensemble SHALL start the part as `mail-delivery` requires for every mail.

#### Scenario: English plain text with one gathering
- **WHEN** Adunata sends the reminder of Weihnachtsoratorium 2027 naming only "Generalprobe" in St. Sylvestri on Friday, December 17, 2027 with the last day to answer December 1, 2027 to the English-speaking member Clara on an instance without the name of the ensemble and without a contact mail address
- **THEN** the plain text part reads, line by line: "Weihnachtsoratorium 2027", "one open gathering", "", "Hello Clara,", "", "you are in the line-up of Weihnachtsoratorium 2027. Tell us for the gatherings below whether you come.", "", "Answer through the link. A reply to this mail does not reach Adunata.", "", "https://<public URL>/project#<secret>", "", "This link is personal. Please do not forward this mail, because it works without a password.", "", "---", "", "St. Sylvestri, December 2027", "Generalprobe", "Friday, December 17, 2027", "Answers until the end of December 1, 2027", "", "The attached file adds the gathering to your calendar. That does not answer the invitation yet.", followed by the footer

#### Scenario: German plain text with the name of the ensemble
- **WHEN** Adunata sends the same reminder to a German-speaking member on an instance with the name of the ensemble and without a contact mail address
- **THEN** the plain text part starts with the name of the ensemble and an empty line, then holds "Weihnachtsoratorium 2027", "one open gathering", in German "ein offenes Treffen", the request in German and "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.", before the link

#### Scenario: Plain text with a contact mail address
- **WHEN** Adunata sends the reminder on an instance with a contact mail address
- **THEN** the line before the link reads "Answer through the link.", in German "Antworte über den Link."
