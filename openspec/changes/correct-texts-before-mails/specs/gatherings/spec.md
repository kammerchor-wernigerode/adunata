# Spec Delta

## MODIFIED Requirements

### Requirement: Question before cancelling a gathering
"Cancel gathering", in German "Treffen absagen", SHALL open the question "Cancel {title}?", in German "{title} absagen?", as "Question before a destructive action" of `user-interface` describes. The button "Cancel gathering" SHALL stay on the page while the question is open.

#### Scenario: Question
- **WHEN** an organizer presses "Cancel gathering" on the overview of the gathering "Probe", for which the server counts `cancellationMails` 12
- **THEN** no request to cancel goes out and the question "Cancel Probe?", in German "Probe absagen?", shows, once the server has answered with the number, "12 members get the cancellation mail." and the buttons "Back", in German "Zurück", and "Cancel gathering"

#### Scenario: Confirm
- **WHEN** the organizer presses "Cancel gathering" in the question
- **THEN** the request to cancel goes out once, the question closes and the overview shows the gathering as cancelled

#### Scenario: Back
- **WHEN** the organizer presses "Back" in the question
- **THEN** no request to cancel goes out, the gathering stays open and "Cancel gathering" has the focus

### Requirement: Number of mails in the question before cancelling a gathering
When the question before cancelling a gathering opens, the client SHALL request the overview anew. Its answer SHALL set the description once, by the field `cancellationMails`: "12 members get the cancellation mail.", in German "12 Mitglieder bekommen die Mail zur Absage.", or "One member gets the cancellation mail.", in German "Ein Mitglied bekommt die Mail zur Absage.". When nobody gets the mail, the question SHALL have no description from then on.

#### Scenario: One mail

- **WHEN** an organizer presses "Cancel gathering" and the overview requested by the question carries `cancellationMails` 1
- **THEN** the question shows "One member gets the cancellation mail."

#### Scenario: No mail

- **WHEN** an organizer presses "Cancel gathering" and the overview requested by the question carries `cancellationMails` 0
- **THEN** the question has no description once that answer has arrived

#### Scenario: Members notified since the page loaded

- **WHEN** the page of a gathering loaded its overview with `cancellationMails` 0, another organizer then notifies 12 members and the organizer presses "Cancel gathering" on the unchanged page
- **THEN** the question opens with "Everyone who has a mail about it is informed by mail." and shows "12 members get the cancellation mail." once the overview it requested has arrived

#### Scenario: Later load of the overview

- **WHEN** the question shows "12 members get the cancellation mail." and the page behind it loads its overview again with `cancellationMails` 11
- **THEN** the question still shows "12 members get the cancellation mail."

### Requirement: Gathering cancelled behind the question
When the server refuses the cancellation because the gathering was cancelled or has ended meanwhile, the question SHALL close without an error and the overview SHALL load again. When the gathering was deleted meanwhile, the question SHALL stay open and say so, as "Something that no longer exists" of `user-interface` describes.

#### Scenario: Back after a cancellation by someone else
- **WHEN** another organizer cancels the gathering while the question is open, the overview loads again and the organizer presses "Back"
- **THEN** the question stayed open with its text until then, no request to cancel goes out and the focus is on "Cancelled"

#### Scenario: Cancelled meanwhile
- **WHEN** another organizer cancels the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows and the focus is on "Cancelled"

#### Scenario: Ended meanwhile
- **WHEN** the gathering ends while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question closes, no error shows, the overview shows the gathering as ended and the focus is on the main heading

#### Scenario: Deleted meanwhile
- **WHEN** another organizer deletes the gathering while the question is open and the organizer presses "Cancel gathering" in the question
- **THEN** the question stays open and shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", with the link "To the gatherings", in German "Zu den Treffen"

### Requirement: Question before cancelling while the number of mails is unknown
Until the overview that the question before a cancellation requests has arrived, and for as long as the question is open when that request fails or its answer holds no number, its description SHALL read "Everyone who has a mail about it is informed by mail.", in German "Alle, die eine Mail dazu haben, werden per Mail informiert.". A number that the page loaded before SHALL not change that. An answer that arrives after the organizer has pressed the confirming button SHALL not change the description.

#### Scenario: Question before the overview has loaded
- **WHEN** an organizer chooses "Cancel gathering" on the overview of the gathering "Probe" before the overview has loaded
- **THEN** the question "Cancel Probe?" says "Everyone who has a mail about it is informed by mail." until the overview it requested has arrived, and then follows its number

#### Scenario: Reload failed after a notification
- **WHEN** an organizer notified the line-up of a gathering whose overview carried `cancellationMails` 0, the overview then failed to load again, the organizer chooses "Cancel gathering" and the request of the question fails too
- **THEN** the question says "Everyone who has a mail about it is informed by mail." and keeps that text

#### Scenario: Older number on the page
- **WHEN** the page loaded its overview with `cancellationMails` 0, an organizer chooses "Cancel gathering" and the request of the question has no answer yet
- **THEN** the question says "Everyone who has a mail about it is informed by mail."

#### Scenario: Answer after the confirmation
- **WHEN** an organizer confirms the question before its request for the overview has an answer, and an overview with `cancellationMails` 0 arrives while the cancellation still runs
- **THEN** the question still says "Everyone who has a mail about it is informed by mail."

### Requirement: Members counted in the question before a cancellation
The number in the question before a cancellation SHALL include asked members to whom a mail of a project named the gathering and SHALL leave out members who are neither notified nor named.

#### Scenario: Asked member and member not notified
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering in a project with 3 notified invitations, one invitation that is neither notified nor named in a mail, and one asked member to whom a mail of the project named the gathering
- **THEN** the question reads "4 members get the cancellation mail." once the overview it requested has arrived

#### Scenario: Nobody gets a mail
- **WHEN** an organizer chooses "Cancel gathering" on the overview of a gathering whose only invitation is not notified and not named in a mail
- **THEN** the question shows its title and its two buttons and has no description once the overview it requested has arrived
