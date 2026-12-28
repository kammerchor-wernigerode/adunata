# projects Delta

## ADDED Requirements

### Requirement: Link to a project after a change of the mail address
A change of the mail address of a member SHALL stop every link of the member to a project whose mail was sent or failed, as a revocation does, and every old link to a gathering that opens a project. The member SHALL stay asked or in the line-up, and stored declines SHALL stay. A link to a project that has ended SHALL stop too, so a gathering that joins the project later does not bring it back.

#### Scenario: Member of the line-up
- **WHEN** a mail of a project reached the old address of Clara, who is in the line-up, and an organizer changes her address without sending new links
- **THEN** the link opens the page of an invalid link, Clara stays in the line-up with her responses and the section "Link to the project" of her page reads "link revoked" followed by the state of the newest mail

#### Scenario: Old link to a gathering
- **WHEN** Clara became asked through the join of "Adventssingen" and her address changes
- **THEN** her old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Ended project that grows
- **WHEN** the project of a mailed link ended yesterday, the address of its member changes and a gathering of next month then joins the project
- **THEN** the link opens the page of an invalid link

### Requirement: Gathering that joins a project during a change of the mail address
When a gathering joins a project while the mail address of a member changes and the change can therefore not stop the old link of the member to that gathering, the change SHALL fail and store nothing.

#### Scenario: Gathering that joins a project during the change
- **WHEN** Clara has a mailed link to "Adventssingen", an organizer changes her address while "Adventssingen" joins a project and the join ends first
- **THEN** the change fails as an unexpected error and her address stays, and a second save stops her old link to "Adventssingen"

### Requirement: Link to a project that did not go to the old address
A change of the mail address SHALL keep a link to a project whose mail still waits, because that mail goes to the new address, unless a new link to the project replaces it. The kept link SHALL not count as a link that stops and SHALL by itself cause no new mail. Old links to gatherings SHALL stop also then. When a delivery of the mail is in progress, the change SHALL wait until that attempt ends and then decide.

#### Scenario: Mail of the project waits
- **WHEN** the first mail of a project to Mia still waits in the outbox and an organizer changes her address
- **THEN** the outbox holds that one mail with the new address and its link opens the project

### Requirement: New link to a project after a change of the mail address
When the organizer chose to send new links, Adunata SHALL send for each project with a link that stopped the mail with a new link that it can send today. An active asked member SHALL get the mail of "Invite again" and a member of the line-up who is a recipient of the reminder of the project SHALL get that reminder. The new mail SHALL replace a waiting mail of the project and its link. Where neither can go out, no mail SHALL go out and the link SHALL stop all the same.

#### Scenario: Asked member
- **WHEN** Mia is asked for a project with a gathering that takes responses and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail "Invite again" to the new address, its link opens the project and the old link opens the page of an invalid link

#### Scenario: Member of the line-up with an open gathering
- **WHEN** the same change concerns Clara, who is in the line-up and has no response at a gathering that takes responses
- **THEN** the outbox holds one reminder of the project to the new address and its link opens the project

#### Scenario: Waiting mail from before "Stop asking"
- **WHEN** a mail of the project to Mia still waits, an organizer stopped asking her, "Adventssingen" with her mailed link then joined the project and an organizer changes her address and chooses "Save and send new links"
- **THEN** the outbox holds one mail of the project to the new address, its link opens the project and her old link to "Adventssingen" opens the page of an invalid link

#### Scenario: Everything answered
- **WHEN** the same change concerns a member of the line-up who answered every gathering that takes responses
- **THEN** the link stops working and no mail of the project goes out
