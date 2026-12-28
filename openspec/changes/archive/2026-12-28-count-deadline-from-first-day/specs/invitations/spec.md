# Spec Delta

## MODIFIED Requirements

### Requirement: Reminders end at the deadline
Adunata SHALL refuse to remind pending members once the deadline for responses of the gathering has passed, with status 422 and the error code `deadlinePassed` on the field `gathering`. It SHALL then change no link and queue no mail. A cancelled or ended gathering SHALL keep its error code, and a gathering that has begun SHALL keep the code `begun`. Inviting members and resending an invitation SHALL stay possible after the deadline until the gathering has ended.

#### Scenario: Remind after the deadline
- **WHEN** today is 8 March 2027, a gathering has the first day 14 March 2027 and a deadline of 7 days and an organizer reminds its pending members
- **THEN** Adunata answers with status 422 and `{"errors":[{"field":"gathering","code":"deadlinePassed"}]}`, changes no link and queues no mail

#### Scenario: Remind on the last day to answer
- **WHEN** today is 7 March 2027 for the same gathering and an organizer reminds its pending members
- **THEN** Adunata queues a reminder for each of them

#### Scenario: Invite and resend after the deadline
- **WHEN** the deadline of a gathering has passed, it has not begun and an organizer invites a member or resends an invitation
- **THEN** Adunata accepts and queues the mail

### Requirement: Last day to answer in mails
When the gathering has a deadline, the invitation and reminder mails SHALL name the last day to answer as one date in the member's language, the last day included. An invitation sent after the deadline SHALL instead say that it passed and that the member can still decline through the link. Without a deadline both mails SHALL name no last day. An invitation composed once the gathering has begun SHALL instead say that the member can no longer respond, which wins over a passed deadline.

#### Scenario: Invitation with a deadline
- **WHEN** Adunata invites a member whose language is German to a gathering with the first day 14 March 2027 and a deadline of 7 days before 8 March 2027
- **THEN** both parts of the mail read "Please answer by the end of March 7, 2027.", in German "Bitte antworte bis einschließlich 7. März 2027.", and no German part reads "bis zum"

#### Scenario: Reminder with a deadline
- **WHEN** Adunata reminds a member whose language is English for the same gathering
- **THEN** the mail names `March 7, 2027` as the last day to answer with "by the end of"

#### Scenario: Invitation after the deadline
- **WHEN** Adunata invites a member to a gathering whose deadline has passed and which has not begun
- **THEN** the mail says that the deadline passed on the last day to answer and that the member can still decline through the link, holds no request "whether and when you come", in German "ob und wann du kommst", and still shows the button

#### Scenario: No deadline
- **WHEN** Adunata invites a member to a gathering without a deadline
- **THEN** the mail names no last day to answer

#### Scenario: Begun gathering without a deadline
- **WHEN** a gathering without a deadline has begun and has not ended and an organizer invites a member whose language is German
- **THEN** both parts of the mail read "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering.", in German "das Treffen hat begonnen. Über deinen persönlichen Link kannst du deshalb nicht mehr antworten. Sprich mit den Leuten, die das Treffen planen.", and no part reads "whether and when you come", in German "ob und wann du kommst"

#### Scenario: Begun gathering with a passed deadline
- **WHEN** a gathering whose deadline has passed has begun and has not ended and an organizer resends an invitation to a member whose language is English
- **THEN** both parts of the mail read "the gathering has begun, so you can no longer respond through your personal link. Speak with the people who plan the gathering." and no part names the deadline or reads "decline"
