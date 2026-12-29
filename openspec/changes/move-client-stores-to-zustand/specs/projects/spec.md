# Spec Delta

## ADDED Requirements

### Requirement: Fold of a group across tabs
When an organizer opens or folds a group of the line-up in one tab and the browser stores it, that group in every other open tab of the same browser SHALL follow without a reload while its line-up folds.

#### Scenario: Group opened in another tab
- **WHEN** two tabs show the folded groups of a line-up with 24 members in a narrow container and an organizer opens the group "Alto" in one of them
- **THEN** "Alto" stands open in the other tab too and every other group stays folded

## MODIFIED Requirements

### Requirement: Remembered fold of a group while storage fails
A storage that refuses to store a choice SHALL leave the choice in force until the page reloads or another tab stores a choice, also on the page of another project. A storage that can no longer be read SHALL leave a choice stored since the page loaded in force until the page reloads.

#### Scenario: Storage that can no longer be read
- **WHEN** an organizer opens the group "Alto" in a narrow container, the browser then refuses to read the storage of the device and the organizer opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there

#### Scenario: Blocked storage on another project
- **WHEN** the browser blocks the storage of the device, an organizer opens the group "Alto" in a narrow container and then opens the page of another project with 30 members in the line-up
- **THEN** "Alto" stands open there
