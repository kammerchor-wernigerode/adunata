# Spec Delta

## MODIFIED Requirements

### Requirement: Retry of failed deliveries
Adunata SHALL retry a failed delivery with increasing delays. It SHALL stop retrying once a configurable number of hours has passed since the mail was queued and mark the mail as failed. The number SHALL be a whole number from 1 to 168 and SHALL be 24 by default. The last attempt SHALL happen when that time has passed, unless the mail expires earlier. The time SHALL count from the moment the mail was queued, also while Adunata does not run.

#### Scenario: Mail server comes back
- **WHEN** a delivery fails and the mail server is reachable again at a later attempt
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Permanent failure
- **WHEN** a delivery fails and the configured number of hours has passed since the mail was queued
- **THEN** Adunata marks the mail as failed and stops retrying

#### Scenario: Restart with pending mail
- **WHEN** Adunata restarts while the outbox holds mail that is not yet sent and has not expired
- **THEN** it resumes sending that mail

#### Scenario: Outage over a night
- **WHEN** the mail server is unreachable for 12 hours after a mail without an expiry was queued and Adunata runs with the default settings
- **THEN** the mail still waits, and Adunata delivers it at the next attempt after the mail server is back

#### Scenario: Last attempt at the limit
- **WHEN** a delivery of a mail without an expiry fails and the usual delay would end after the configured number of hours
- **THEN** Adunata plans the next attempt for the moment in which that time has passed

#### Scenario: Refusal of the mail server
- **WHEN** the mail server answers an attempt with a 5xx reply, such as 550 or 535, or with a 4xx reply and the configured number of hours has not passed
- **THEN** the mail keeps waiting for its next attempt or its expiry

#### Scenario: Number of hours out of range
- **WHEN** Adunata starts with `ADNT_MAIL_RETRY_HOURS` set to `0` or to `169`
- **THEN** it exits with status 78 and a message that names `ADNT_MAIL_RETRY_HOURS` and the range

#### Scenario: Start after the time has passed
- **WHEN** Adunata starts with a waiting mail without an expiry that was queued longer ago than the configured number of hours and the mail server refuses the next attempt
- **THEN** Adunata marks the mail as failed after that one attempt

## ADDED Requirements

### Requirement: Expiry of a mail
A mail MAY carry an expiry that the action sets when it queues the mail. At or after the expiry Adunata SHALL start no attempt to deliver the mail and SHALL mark it as failed, also when the expiry passed while Adunata did not run. The earlier of the expiry and the end of the configured hours SHALL end the wait. A mail without an expiry SHALL wait as the requirement on retries says.

#### Scenario: Mail server comes back after the expiry
- **WHEN** a waiting mail reaches its expiry during an outage and the mail server is reachable again afterwards
- **THEN** the mail server receives nothing of that mail, and the outbox holds it as failed

#### Scenario: Exactly at the expiry
- **WHEN** a mail is due in the moment of its expiry
- **THEN** Adunata contacts no mail server for it and marks it as failed

#### Scenario: Before the expiry
- **WHEN** a mail with an expiry is due before that time and the mail server accepts it
- **THEN** Adunata delivers the mail and marks it as sent

#### Scenario: Delay that would end after the expiry
- **WHEN** a delivery fails before the expiry and the usual delay would end after it
- **THEN** the mail waits until its expiry, and Adunata then marks it as failed without a further attempt

#### Scenario: Expiry after the configured hours
- **WHEN** a delivery fails after the configured number of hours has passed and the expiry of the mail is still ahead
- **THEN** Adunata marks the mail as failed after that attempt

#### Scenario: Expiry while Adunata did not run
- **WHEN** Adunata starts with a waiting mail whose expiry has passed and the mail server is reachable
- **THEN** Adunata makes no attempt for the mail and marks it as failed

#### Scenario: Content of an expired mail
- **WHEN** Adunata marks a mail as failed because it expired
- **THEN** the outbox keeps no recipient, subject, content, calendar file or link of that mail, and its number of attempts counts only the attempts whose result the outbox stored

### Requirement: Log entry of an expired mail
Adunata SHALL log a mail that it marks as failed because of its expiry with the message `mail failed for good` at the level `error`, once the outbox holds the mail as failed. The entry SHALL name the outbox entry, the number of attempts whose result the outbox stored and the kind of failure `expired`, which no other failure uses.

#### Scenario: Expired after failed attempts
- **WHEN** a mail expires after two failed attempts
- **THEN** the log holds one entry `mail failed for good` at the level `error` for it with the attempt number 2 and the kind `expired`, and the entry names neither recipient nor link

#### Scenario: Expired before the first attempt
- **WHEN** a mail expires before Adunata made an attempt
- **THEN** the entry `mail failed for good` has the attempt number 0 and the kind `expired`
