## MODIFIED Requirements

### Requirement: Personal link
Each notified invitation SHALL have its own link that identifies it through a random secret of at least 128 bits. An invitation that is not notified SHALL have no link. Adunata SHALL store only a hash of the secret. The link SHALL grant access to that one invitation and nothing else. The one exception is the link of a member who leaves a gathering because it joins a project and becomes asked there. That link SHALL stop opening the gathering and SHALL open the project instead, as "Old link to a gathering in a project" of `projects` describes. When the operator set a contact mail address, the page of an invalid link SHALL show it after its text in one sentence, as a link that opens a new mail to that address.

#### Scenario: Open a valid link
- **WHEN** a member opens the personal link of an invitation
- **THEN** Adunata shows the response form for that invitation without asking for a sign-in

#### Scenario: Guessed link
- **WHEN** someone opens a link with a secret that matches neither an invitation nor a link to a project
- **THEN** Adunata shows a page that says the link is invalid and reveals no gathering or member

#### Scenario: Link of a member who became asked
- **WHEN** Clara declined the gathering "Adventssingen", it joins the project Weihnachtsoratorium and Clara opens her link to "Adventssingen"
- **THEN** `GET /api/invitation` with her secret answers with status 404 and the browser shows the page of Clara in Weihnachtsoratorium at `/project`

#### Scenario: Text of an invalid link
- **WHEN** a member opens a personal link that a newer one replaced and the operator set no contact mail address
- **THEN** the page reads "This link is not valid", in German "Dieser Link ist nicht gültig", says that the member did nothing wrong, points to the newest mail about the gathering and to the people who plan it, and offers no action

#### Scenario: Contact on the page of an invalid link
- **WHEN** the operator set the contact mail address `orga@example.org` and a member opens a link that the server does not know, or a link without a secret
- **THEN** after its text the page reads "You can also write to orga@example.org.", in German "Du kannst auch an orga@example.org schreiben."
- **AND** the address is a link to `mailto:orga@example.org`

#### Scenario: Contact only on the page of an invalid link
- **WHEN** the operator set a contact mail address and a member opens a valid personal link
- **THEN** the page does not show the contact address
