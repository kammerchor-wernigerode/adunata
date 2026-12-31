# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Subject and heading of the sign-in mail with the name`
- TO: `### Requirement: Subject and heading of the sign-in mail`

- FROM: `### Requirement: Sentence and button of the sign-in mail with the name`
- TO: `### Requirement: Sentence and button of the sign-in mail`

- FROM: `### Requirement: Reply lines of the reminder with the name`
- TO: `### Requirement: Reply lines of the reminder without a contact mail address`

## MODIFIED Requirements

### Requirement: Subject and heading of the sign-in mail
The subject and the heading of the sign-in mail SHALL read "Your sign-in link", in German "Dein Anmeldelink". When the operator set the name of the ensemble, " · " and the name SHALL follow in the subject and not in the heading.

#### Scenario: Sign-in mail with the name
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and an English-speaking organizer requests a sign-in link
- **THEN** the subject is "Your sign-in link · Vocal Ensemble Lindenhall", the heading is "Your sign-in link", the button reads "Sign in now" and neither the subject nor the body holds "Adunata"

#### Scenario: Sign-in mail without the name
- **WHEN** the operator set no name and an English-speaking organizer requests a sign-in link
- **THEN** the subject and the heading are "Your sign-in link", the button reads "Sign in now" and neither the subject nor the body holds "Adunata"

### Requirement: Sentence and button of the sign-in mail
The sentence of the sign-in mail SHALL read "open this link within one hour to sign in. It works once. Open it on the device you want to work on.", in German "öffne diesen Link innerhalb einer Stunde, um dich anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.". Its button SHALL read "Sign in now", in German "Jetzt anmelden".

#### Scenario: Button with the name
- **WHEN** a German-speaking organizer requests a sign-in link, once on an instance with the name of the ensemble and once on one without
- **THEN** the button reads "Sign in now", in German "Jetzt anmelden", in both mails, and both hold the same sentence

### Requirement: Reply lines of the reminder without a contact mail address
When the operator set no contact mail address, the reply line of the reminder SHALL read "Answer with the button. A reply to this mail does not arrive.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an.". Its other reply line SHALL read "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.".

#### Scenario: Reminder with the name
- **WHEN** the operator set no contact mail address and Adunata sends a reminder, once with and once without the name of the ensemble
- **THEN** the reply lines of both mails read at their end "A reply to this mail does not arrive.", in German "Eine Antwort auf diese Mail kommt nicht an.", and the reply lines hold no "Adunata"

### Requirement: Reply lines with a contact mail address
When the operator set a contact mail address, the reply line of the HTML part SHALL read "Answer with the button.", in German "Antworte über den Button.", and the reply line of the plain text part SHALL read "Answer through the link.", in German "Antworte über den Link.". This SHALL hold for every mail with a reply line, with and without the name of the ensemble.

#### Scenario: Reminder with a contact mail address
- **WHEN** the operator set a contact mail address and Adunata sends a reminder of a gathering, a reminder of a project and a mail "Invite again", once with and once without the name of the ensemble
- **THEN** each HTML part holds "Answer with the button.", in German "Antworte über den Button.", each plain text part holds "Answer through the link.", in German "Antworte über den Link.", and no part says that a reply does not arrive

## REMOVED Requirements

### Requirement: Reply lines of the reminder without the name
**Reason**: The reply lines no longer name the product, so they read the same with and without the name of the ensemble.
**Migration**: "Reply lines of the reminder without a contact mail address" covers both cases.
