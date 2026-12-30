# Spec Delta

## MODIFIED Requirements

### Requirement: Resend and revoke
An organizer SHALL be able to resend an invitation. The page of one invitation SHALL offer it as "Send invitation", in German "Einladung senden". Resending SHALL create a new link and revoke the old one. An organizer SHALL be able to revoke a link without sending a new one.

#### Scenario: Resend
- **WHEN** an organizer resends an invitation
- **THEN** the member receives a mail with a new link and the old link no longer works

#### Scenario: Revoke without resend
- **WHEN** an organizer revokes a link without sending a new one
- **THEN** the link no longer works and Adunata sends no mail

#### Scenario: Old link after resend
- **WHEN** a member opens a link that was revoked
- **THEN** Adunata shows that the link is no longer valid and accepts no response

### Requirement: New personal link after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each personal link to a gathering that stopped the mail that "Send invitation" sends, with a new link, to the new address. It SHALL send none for a gathering that is cancelled or has ended, for a taken out invitation and for an inactive member. Those links SHALL stop all the same.

#### Scenario: New link
- **WHEN** an organizer changes the address of a member with a mailed link to an upcoming gathering and chooses "Save and send new links"
- **THEN** the outbox holds one invitation mail to the new address, its link opens the response form with the earlier response and the old link opens the page of an invalid link

#### Scenario: Cancelled gathering
- **WHEN** the same change concerns a member whose only mailed link belongs to a cancelled gathering
- **THEN** the link stops working and the outbox holds no new mail

#### Scenario: Inactive member
- **WHEN** an organizer changes the address of a member and unticks "Active" in the same save and chooses "Save and send new links"
- **THEN** the links stop working and the outbox holds no new mail

#### Scenario: Revoked link
- **WHEN** the link of an invitation was revoked before the change
- **THEN** it stays revoked and no mail about that invitation goes out
