# invitations Delta

## ADDED Requirements

### Requirement: Personal link after a change of the mail address
A change of the mail address of a member SHALL stop every personal link to a gathering whose mail was sent or failed, as a revocation does. This SHALL hold for a gathering that is open, has ended or is cancelled and for an invitation that is taken out. The invitation SHALL stay notified and keep its response.

#### Scenario: Link in the old mailbox
- **WHEN** an invitation mail reached the old address, an organizer changes the address without sending new links and somebody opens the link
- **THEN** the page of an invalid link opens, a response through the link is refused and the overview still shows the earlier response of the member

#### Scenario: Ended gathering
- **WHEN** the gathering of a mailed link ended last week and the address of its member changes
- **THEN** the link opens the page of an invalid link

#### Scenario: Another member
- **WHEN** the address of Anna changes and Ben has a link to the same gathering
- **THEN** the link of Ben still works

### Requirement: Personal link that did not go to the old address
A change of the mail address SHALL keep a personal link whose mail still waits, because that mail goes to the new address, and a personal link that no mail carried. Neither SHALL count as a link that stops and neither SHALL cause a new mail. When a delivery of the mail is in progress, the change SHALL wait until that attempt ends and then decide. A cancellation mail SHALL not count as a mail that carried a link. While it waits, it SHALL keep no link.

#### Scenario: Invitation mail waits
- **WHEN** the mail server is unreachable, the invitation mail to a member waits and an organizer changes the address of the member
- **THEN** no dialog opens, the outbox holds that one mail with the new address and its link opens the response form

#### Scenario: Delivery in progress
- **WHEN** the mail server accepts the invitation mail while the change of the address waits for that delivery
- **THEN** the link of that mail counts as a link that stops

#### Scenario: Link without a mail
- **WHEN** the mail of a project notified a member at three gatherings, no mail about a single gathering went to the member and the address changes
- **THEN** of these links only the link to the project counts and stops

#### Scenario: Cancellation of a gathering without a mail about its link
- **WHEN** only the mail of a project notified a member at a gathering, the gathering is cancelled, the cancellation mail was sent and the address changes
- **THEN** the link of the member to the gathering does not count

#### Scenario: Cancellation that waited for the sender
- **WHEN** the cancellation of a gathering waits for an action that sends an invitation mail, that mail reaches the old address and the address changes
- **THEN** the link of that mail counts and stops working

#### Scenario: Cancellation waits
- **WHEN** an invitation mail reached the old address, the gathering was cancelled, the cancellation mail waits and the address changes
- **THEN** the link of the invitation mail stops working

### Requirement: New personal link after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each personal link to a gathering that stopped the mail that "Resend" sends, with a new link, to the new address. It SHALL send none for a gathering that is cancelled or has ended, for a taken out invitation and for an inactive member. Those links SHALL stop all the same.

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
