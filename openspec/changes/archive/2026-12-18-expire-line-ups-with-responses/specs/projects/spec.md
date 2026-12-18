## ADDED Requirements

### Requirement: Expiry of the line-up of a project
Once the last day of the last gathering of a project, counting cancelled gatherings, lies further back than the retention period for whole responses, the retention SHALL delete the line-up of the project, its asked members with their stored declines, every link to the project and the record of every mail of the project. The project SHALL stay with its name, its description and its gatherings. A project without a gathering SHALL keep all of it. Adunata SHALL send no mail.

#### Scenario: Project past the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 366 days ago, Clara is in its line-up, Mia is asked with a link to the project and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty, Mia's link to the project opens the page of an invalid link, the project keeps its name, its description and its gatherings and the outbox of mails holds no new mail

#### Scenario: Project within the period
- **WHEN** the operator configured the default periods, the last gathering of Weihnachtsoratorium ended 365 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Cancelled last gathering counts
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, its last gathering is cancelled and ended 300 days ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Project without a gathering
- **WHEN** the operator configured the default periods, the project Sommer was created two years ago, has no gathering or lost every gathering by deletion, holds Clara in its line-up and Mia as asked and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: New gathering before the period ends
- **WHEN** the operator configured the default periods, a gathering of Weihnachtsoratorium ended 400 days ago, an organizer added a gathering that ends next month and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked

#### Scenario: Deleted gathering moves the last day back
- **WHEN** the operator configured the default periods, the gatherings of Weihnachtsoratorium ended 400 and 100 days ago, an organizer deletes the one that ended 100 days ago and the retention runs
- **THEN** the line-up of Weihnachtsoratorium and its asked members are empty

#### Scenario: Keep everything
- **WHEN** the operator set the period for whole responses to `never`, the last gathering of Weihnachtsoratorium ended two years ago and the retention runs
- **THEN** Clara stays in its line-up and Mia stays asked with her link to the project

#### Scenario: Page of a project after its line-up expired
- **WHEN** an organizer opens the page of Weihnachtsoratorium after the retention deleted its line-up and its asked members
- **THEN** the page shows the project with its gatherings, the section reads "Line-up (0)" and "Nobody is in the line-up yet.", in German "Noch niemand wirkt mit.", the page has no trigger "Asked" and shows no error
