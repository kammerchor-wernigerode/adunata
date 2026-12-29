# Spec Delta

## ADDED Requirements

### Requirement: Kept overview behind a skeleton or a failure
A skeleton or a failure in place of the overview SHALL not reset its search, its filters, "Sort by", "Group by" or the open or closed state of "More filters". "Return to the overview" SHALL also hold when the overview first shows a skeleton or a failure on that return.

#### Scenario: Skeleton on the return
- **WHEN** an organizer searches the overview for "Becker" and turns on "Accepted", in German "Zusagen", opens a member from the list, returns, and the overview shows its skeleton before its data
- **THEN** the search field reads "Becker" and "Accepted" is on once the data are there

#### Scenario: Failure on the return
- **WHEN** the overview fails on that return and the organizer presses "Try again", in German "Erneut versuchen", which succeeds
- **THEN** the search field reads "Becker" and "Accepted" is on
