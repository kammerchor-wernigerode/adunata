# Spec Delta

## MODIFIED Requirements

### Requirement: Retry of failed deliveries
Adunata SHALL retry a failed delivery with increasing delays. It SHALL stop retrying once a configurable number of hours has passed since the mail was queued and mark the mail as failed. The number SHALL be a whole number from 1 to 168 and SHALL be 24 by default. The last attempt SHALL happen when that time has passed. The time SHALL count from the moment the mail was queued, also while Adunata does not run.

#### Scenario: Mail server comes back
- **WHEN** a delivery fails and the mail server is reachable again at a later attempt
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Permanent failure
- **WHEN** a delivery fails and the configured number of hours has passed since the mail was queued
- **THEN** Adunata marks the mail as failed and stops retrying

#### Scenario: Restart with pending mail
- **WHEN** Adunata restarts while the outbox holds mail that is not yet sent
- **THEN** it resumes sending that mail

#### Scenario: Outage over a night
- **WHEN** the mail server is unreachable for 12 hours after a mail was queued and Adunata runs with the default settings
- **THEN** the mail still waits, and Adunata delivers it at the next attempt after the mail server is back

#### Scenario: Last attempt at the limit
- **WHEN** a delivery fails and the usual delay would end after the configured number of hours
- **THEN** Adunata plans the next attempt for the moment in which that time has passed

#### Scenario: Refusal of the mail server
- **WHEN** the mail server answers an attempt with a 5xx reply, such as 550 or 535, or with a 4xx reply and the configured number of hours has not passed
- **THEN** the mail keeps waiting for its next attempt

#### Scenario: Number of hours out of range
- **WHEN** Adunata starts with `ADNT_MAIL_RETRY_HOURS` set to `0` or to `169`
- **THEN** it exits with status 78 and a message that names `ADNT_MAIL_RETRY_HOURS` and the range

#### Scenario: Start after the time has passed
- **WHEN** Adunata starts with a waiting mail that was queued longer ago than the configured number of hours and the mail server refuses the next attempt
- **THEN** Adunata marks the mail as failed after that one attempt

### Requirement: Content removed after delivery
Adunata SHALL remove the recipient, the subject, the content and the calendar file of a mail from the outbox as soon as the mail server accepts the mail or Adunata marks it as failed. It SHALL keep all of them while a failed delivery waits for its next attempt. It SHALL keep the times and the number of attempts.

#### Scenario: Accepted mail
- **WHEN** the mail server accepts an invitation mail
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail

#### Scenario: Failed mail
- **WHEN** Adunata marks a mail as failed
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail and still records that it failed and after how many attempts

#### Scenario: Retry keeps the calendar file
- **WHEN** the delivery of a mail with a calendar file fails and the mail keeps waiting
- **THEN** the outbox still holds the calendar file, and the next successful attempt delivers it as the attachment

## ADDED Requirements

### Requirement: Early end for a mail that Adunata cannot build
Adunata SHALL mark a mail as failed at its first attempt when it cannot build the mail or its recipient address, because no later attempt can change that. A reply of the mail server SHALL never end the retries before the configured time.

#### Scenario: Recipient address that cannot be sent to
- **WHEN** the outbox holds a waiting mail whose recipient address Adunata cannot turn into an address of a mail
- **THEN** Adunata marks the mail as failed at its first attempt and contacts no mail server for it

### Requirement: Log entry of the last attempt
Adunata SHALL log the attempt that marks a mail as failed with the message `mail failed for good` at the level `error`, once the outbox holds the mail as failed. It SHALL log a failed attempt that it repeats with the message `mail delivery failed` at the level `warn`. Both entries SHALL name the outbox entry, the number of the attempt and the kind of failure. For a refusal of the mail server the kind SHALL hold the three digits of the reply code and nothing of the reply text.

#### Scenario: Attempt that Adunata repeats
- **WHEN** a delivery fails and the mail keeps waiting
- **THEN** the log holds one entry `mail delivery failed` for that attempt and no entry `mail failed for good`

#### Scenario: Attempt that ends the wait
- **WHEN** a delivery fails and Adunata marks the mail as failed
- **THEN** the log holds one entry `mail failed for good` at the level `error` for that attempt, with the outbox entry, the number of the attempt and the kind of failure, and no entry `mail delivery failed` for it

#### Scenario: Reply code in the log
- **WHEN** the mail server answers an attempt with the reply `535 5.7.8 Authentication credentials invalid`
- **THEN** the entry names the kind `permanent rejection 535` and holds no other part of the reply

#### Scenario: Failure that cannot be stored
- **WHEN** an attempt would mark a mail as failed and the outbox cannot store that
- **THEN** the log holds the entry `mail delivery failed` for the attempt and no entry `mail failed for good`, and the mail keeps waiting
