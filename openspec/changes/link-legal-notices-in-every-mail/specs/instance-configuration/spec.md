## MODIFIED Requirements

### Requirement: Privacy notice and imprint
The operator SHALL be able to set the address of a privacy notice and of an imprint. Adunata SHALL link each one that is set on every page and in every mail it sends, that is the invitation mail, the reminder mail, the cancellation mail and the sign-in mail. In a mail the links SHALL form a footer after the content, in the HTML part inside the surface, that looks the same in every mail. Each link SHALL carry the label "Privacy notice", in German "Datenschutzerklärung", or "Imprint", in German "Impressum", in the language of the recipient.

#### Scenario: Both addresses set
- **WHEN** the operator set both addresses and a member opens the response page
- **THEN** the page links the privacy notice and the imprint

#### Scenario: Same footer in every mail
- **WHEN** the operator set both addresses and Adunata queues an invitation mail, a reminder mail, a cancellation mail and a sign-in mail to recipients whose language is English
- **THEN** the HTML part of each mail ends its content with the same footer, which links "Privacy notice" to the address of the privacy notice and "Imprint" to the address of the imprint
- **AND** the plain text part of each mail ends with the same lines "Privacy notice: <address>" and "Imprint: <address>" after a line "--"

#### Scenario: Only one address set
- **WHEN** the operator set only the address of the imprint and Adunata queues a mail
- **THEN** the footer of the mail links the imprint and not the privacy notice

#### Scenario: No address set
- **WHEN** the operator set neither address
- **THEN** pages and mails show no such links and a mail has no footer
