# Spec Delta

## ADDED Requirements

### Requirement: Question before taking off a gathering
"Take off this gathering", in German "Von diesem Treffen nehmen", SHALL open the question "Take {name} off this gathering?", in German "{name} von diesem Treffen nehmen?", as "Question before a destructive action" of `user-interface` describes, with the sentence of consequence of the section "This gathering" as its description.

#### Scenario: Question
- **WHEN** an organizer presses "Take off this gathering" on the page of the invitation of Clara Grün
- **THEN** no request goes out and the question "Take Clara Grün off this gathering?", in German "Clara Grün von diesem Treffen nehmen?", shows "The response lapses and the link to this gathering stops working. Clara Grün stays in the line-up.", in German "Die Antwort verfällt und der Link zu diesem Treffen gilt nicht mehr. Clara Grün wirkt weiter im Projekt mit.", and the buttons "Back", in German "Zurück", and "Take off this gathering"

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out and Clara stays at the gathering

### Requirement: Outcome of a confirmed taking off a gathering
After the confirmation of the question, Adunata SHALL take the member off the gathering and open its overview with "{name} was taken off this gathering.", in German "{name} ist von diesem Treffen genommen.", as an `Alert` of the kind success with `data-arrival-focus`. A failed removal SHALL show the text of `error-unexpected` in the open question, as "Failure in the question" of `user-interface` describes, and the member SHALL stay at the gathering.

#### Scenario: Confirm
- **WHEN** an organizer presses "Take off this gathering" for Clara Grün and confirms the question
- **THEN** the overview of the gathering opens with the focus on "Clara Grün was taken off this gathering." and lists Clara under "Taken out"

#### Scenario: Removal fails
- **WHEN** the server answers the removal with status 500
- **THEN** the question stays open, shows the text of `error-unexpected` inside the dialog and Clara stays at the gathering

## MODIFIED Requirements

### Requirement: Cancelling a gathering in a project
For a gathering in a project and for a gathering with an invitation that is not notified yet, the description of the question before a cancellation SHALL read "Everyone who has a mail about it is informed by mail.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert.", in place of the description for a gathering without a project.

#### Scenario: Question in a project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in a project
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail."

#### Scenario: Question after leaving the project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe", which left its project and keeps an invitation that is not notified
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail."

### Requirement: Cancelling a gathering with asked members or unknown invitations
For a gathering whose overview counts more members in `cancellationMails` than it has rows, because a mail of a project named it to a member without a notified invitation there, the description of the question before a cancellation SHALL be the one of a gathering in a project. The same SHALL hold while the invitations of the gathering are not known, because the overview has not loaded or failed to load.

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" in no project before its invitations are known
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail." and keeps that text when the invitations arrive

#### Scenario: Question for asked members after leaving the project
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe", which left its project, whose only invitation is notified and whose overview carries `cancellationMails` 2, because a mail of the project named it to an asked member
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail."

## REMOVED Requirements

### Requirement: Outcome of taking off a gathering
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Outcome of a confirmed taking off a gathering".

### Requirement: Withdraw period of taking off a gathering
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before taking off a gathering".

### Requirement: Notice while the period of taking off runs
**Reason**: The withdraw period goes away. A dialog asks before the action.
**Migration**: See "Question before taking off a gathering".
