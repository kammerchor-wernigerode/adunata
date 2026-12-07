## MODIFIED Requirements

### Requirement: Personal link
Each invitation SHALL have its own link that identifies it through a random secret of at least 128 bits. Adunata SHALL store only a hash of the secret. The link SHALL grant access to that one invitation and nothing else. When the operator set a contact mail address, the page of an invalid link SHALL show it after its text in one sentence, as a link that opens a new mail to that address.

#### Scenario: Open a valid link
- **WHEN** a member opens the personal link of an invitation
- **THEN** Adunata shows the response form for that invitation without asking for a sign-in

#### Scenario: Guessed link
- **WHEN** someone opens a link with a secret that matches no invitation
- **THEN** Adunata shows a page that says the link is invalid and reveals no gathering or member

#### Scenario: Text of an invalid link
- **WHEN** a member opens a personal link that a newer one replaced and the operator set no contact mail address
- **THEN** the page reads "Dieser Link ist nicht gültig", says that the member did nothing wrong, points to the newest mail about the gathering and to the people who plan it, and offers no action

#### Scenario: Contact on the page of an invalid link
- **WHEN** the operator set the contact mail address `orga@example.org` and a member opens a link that the server does not know, or a link without a secret
- **THEN** after its text the German page reads "Du kannst auch an orga@example.org schreiben." and the English page "You can also write to orga@example.org."
- **AND** the address is a link to `mailto:orga@example.org`

#### Scenario: Contact only on the page of an invalid link
- **WHEN** the operator set a contact mail address and a member opens a valid personal link
- **THEN** the page does not show the contact address
