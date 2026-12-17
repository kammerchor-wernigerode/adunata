## MODIFIED Requirements

### Requirement: Cancelling a gathering in a project
For a gathering in a project, for a gathering with an invitation that is not notified yet, for a gathering whose overview counts more members in `cancellationMails` than it has rows, because a mail of a project named it to a member without a notified invitation there, and while the invitations of the gathering are not known, because the overview has not loaded or failed to load, the question before a cancellation SHALL read "Cancel {title} and inform everyone who has a mail about it by mail?", in German "{title} absagen und alle, die eine Mail dazu haben, per Mail informieren?", in place of the question for a gathering without a project.

#### Scenario: Question in a project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in a project
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?"

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in no project before its invitations are known
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?" and keeps that question when the invitations arrive

#### Scenario: Question after leaving the project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe", which left its project and keeps an invitation that is not notified
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?"

#### Scenario: Question for asked members after leaving the project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe", which left its project, whose only invitation is notified and whose overview carries `cancellationMails` 2, because a mail of the project named it to an asked member
- **THEN** the section asks "Cancel Probe and inform everyone who has a mail about it by mail?"
