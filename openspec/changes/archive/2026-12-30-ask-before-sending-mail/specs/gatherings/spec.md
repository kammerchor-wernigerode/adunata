# Spec Delta

## ADDED Requirements

### Requirement: Question before cancelling while the number of mails is unknown
While the overview has not loaded, loads again or failed in its last load, the description of the question before a cancellation SHALL read "Everyone who has a mail about it is informed by mail.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert.".

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" before the overview has loaded
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail." and keeps that text when the overview arrives

#### Scenario: Reload failed after a notification
- **WHEN** an organizer notified the line-up of a gathering whose overview carried `cancellationMails` 0, the overview then failed to load again and the organizer chooses "Cancel gathering"
- **THEN** the question says "Everyone who has a mail about it is informed by mail."

### Requirement: Members counted in the question before a cancellation
The number in the question before a cancellation SHALL include asked members to whom a mail of a project named the gathering and SHALL leave out members who are neither notified nor named.

#### Scenario: Asked member and member not notified
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering in a project with 3 notified invitations, one invitation that is neither notified nor named in a mail, and one asked member to whom a mail of the project named the gathering
- **THEN** the question reads "4 members get the cancellation mail."

#### Scenario: Nobody gets a mail
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering whose only invitation is not notified and not named in a mail
- **THEN** the question shows its title and its two buttons and has no description

## MODIFIED Requirements

### Requirement: Question before cancelling a gathering
"Cancel gathering", in German "Treffen absagen", SHALL open the question "Cancel {title}?", in German "{title} absagen?", as "Question before a destructive action" of `user-interface` describes. While the last loaded overview is up to date, its description SHALL name the number of its field `cancellationMails`, "12 members get the cancellation mail.", in German "12 Mitglieder bekommen die Mail zur Absage.", or "One member gets the cancellation mail.", in German "Ein Mitglied bekommt die Mail zur Absage.". When nobody gets the mail, the question SHALL have no description. The button "Cancel gathering" SHALL stay on the page while the question is open.

#### Scenario: Question
- **WHEN** an organizer presses "Cancel gathering" on the overview of the gathering "Probe", whose overview carries `cancellationMails` 12
- **THEN** no request goes out and the question "Cancel Probe?", in German "Probe absagen?", shows "12 members get the cancellation mail." and the buttons "Back", in German "Zurück", and "Cancel gathering"

#### Scenario: Confirm
- **WHEN** the organizer presses "Cancel gathering" in the question
- **THEN** the request to cancel goes out once, the question closes and the overview shows the gathering as cancelled

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request goes out, the gathering stays open and "Cancel gathering" has the focus
