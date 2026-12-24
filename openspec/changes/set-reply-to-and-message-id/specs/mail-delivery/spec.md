# Spec Delta

## ADDED Requirements

### Requirement: Answers go to the contact mail address
When the operator set the contact mail address of the instance, every mail SHALL carry the header `Reply-To` with that address and no other. This SHALL hold for a confined mail too. When the domain of the address holds characters outside ASCII, the header SHALL carry the domain in its ASCII form. Without a contact mail address no mail SHALL carry the header `Reply-To`.

#### Scenario: Contact mail address set
- **WHEN** the operator set the contact mail address `orga@example.org` and Adunata delivers a mail
- **THEN** the mail server receives the mail with the header `Reply-To: orga@example.org` and with the configured sender address in `From`

#### Scenario: Contact mail address with an international domain
- **WHEN** the operator set the contact mail address `orga@bücher.example` and Adunata delivers a mail
- **THEN** the mail server receives the mail with the header `Reply-To: orga@xn--bcher-kva.example`

#### Scenario: No contact mail address
- **WHEN** the operator set no contact mail address and Adunata delivers a mail
- **THEN** the received mail has no header `Reply-To`

#### Scenario: Confined mail
- **WHEN** mail confinement is on, the operator set the contact mail address `orga@example.org` and Adunata delivers a mail for `ada@example.org`
- **THEN** the mail for the redirect address carries `Reply-To: orga@example.org` next to `X-Original-To: ada@example.org`

### Requirement: Message-ID of every mail
Every mail SHALL carry exactly one header `Message-ID` that Adunata sets itself. The part after the `@` SHALL be the domain of the configured sender address, also for a confined mail. Two mails SHALL never share a `Message-ID`. Every attempt to deliver the same mail SHALL use the same `Message-ID`.

#### Scenario: Domain of the sender address
- **WHEN** the sender address is `Adunata <adunata@example.org>` and Adunata delivers a mail
- **THEN** the received mail has one header `Message-ID` that starts with `<` and ends with `@example.org>`

#### Scenario: Two mails queued by one action
- **WHEN** one action queues two mails in the same transaction and Adunata delivers both
- **THEN** the two received mails have different values in `Message-ID`

#### Scenario: Mail sent a second time
- **WHEN** an attempt to deliver a mail counts as failed although the mail server accepted the mail, and the next attempt delivers it again
- **THEN** both copies carry the same `Message-ID`

### Requirement: Reply lines with a contact mail address
When the operator set a contact mail address, the reply line of the HTML part SHALL read "Answer with the button.", in German "Antworte über den Button.", and the reply line of the plain text part SHALL read "Answer through the link.", in German "Antworte über den Link.". This SHALL hold for every mail with a reply line, with and without the name of the ensemble.

#### Scenario: Reminder with a contact mail address
- **WHEN** the operator set a contact mail address and Adunata sends a reminder of a gathering, a reminder of a project and a mail "Invite again", once with and once without the name of the ensemble
- **THEN** each HTML part holds "Answer with the button.", in German "Antworte über den Button.", each plain text part holds "Answer through the link.", in German "Antworte über den Link.", and no part says that a reply does not arrive or does not reach Adunata

## MODIFIED Requirements

### Requirement: Reply lines of the reminder with the name
When the operator set the name of the ensemble and no contact mail address, the reply line of the reminder SHALL read "Answer with the button. A reply to this mail does not arrive.", in German "Antworte über den Button. Eine Antwort auf diese Mail kommt nicht an.". Its other reply line SHALL read "Answer through the link. A reply to this mail does not arrive.", in German "Antworte über den Link. Eine Antwort auf diese Mail kommt nicht an.". With neither of the two, the reply lines SHALL name "Adunata".

#### Scenario: Reminder with the name
- **WHEN** the operator set a name and no contact mail address and Adunata sends a reminder
- **THEN** the reply line reads at its end "A reply to this mail does not arrive.", in German "Eine Antwort auf diese Mail kommt nicht an.", and the reply lines hold no "Adunata"
