# Spec Delta

## MODIFIED Requirements

### Requirement: Reminder mail
The body of the reminder mail SHALL follow the invitation mail, with the head of a mail about a gathering, the new personal link as the button "Answer now", in German "Jetzt antworten", and the links to the privacy notice and the imprint when the operator configured them. In place of the request to answer it SHALL say that no answer has arrived yet, with the last day to answer when there is one, and how to answer. Without a contact mail address it SHALL also say that a reply to the mail does not reach Adunata. With one, its reply lines SHALL follow the requirement on the reply lines with a contact mail address in the capability `mail-delivery`.

#### Scenario: Reminder content
- **WHEN** Adunata reminds a member and the operator configured a privacy notice and an imprint
- **THEN** the mail says that no answer has arrived yet and contains the title, location, span, the new personal link and both legal links

#### Scenario: Reply by mail
- **WHEN** Adunata reminds a member whose language is German and the operator set neither the name of the ensemble nor a contact mail address
- **THEN** the HTML part holds "Answer with the button. A reply to this mail does not reach Adunata.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt bei Adunata nicht an." and the plain text part holds "Answer through the link. A reply to this mail does not reach Adunata.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an."

#### Scenario: Reminder without a deadline
- **WHEN** Adunata reminds a member whose language is German for a gathering without a deadline
- **THEN** the sentence after the greeting reads "we have no answer from you yet.", in German "von dir ist noch keine Antwort eingegangen."

#### Scenario: Reply by mail with a contact mail address
- **WHEN** Adunata reminds a member and the operator set a contact mail address
- **THEN** the HTML part holds "Answer with the button.", in German "Antworte über den Button.", the plain text part holds "Answer through the link.", in German "Antworte über den Link.", and neither part holds "A reply to this mail", in German "Eine Antwort auf diese Mail"

### Requirement: Reminder mail with the name of the ensemble
When the operator set the name of the ensemble and no contact mail address, the reply lines of the reminder mail SHALL follow the requirement on the reply lines of the reminder with the name in the capability `mail-delivery`.

#### Scenario: Reply by mail with the name
- **WHEN** Adunata reminds a member and the operator set the name of the ensemble and no contact mail address
- **THEN** the reply lines of the reminder hold no "Adunata"
