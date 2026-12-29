# Spec Delta

## ADDED Requirements

### Requirement: Open years across tabs and without storage
When an organizer opens or closes a year in one tab and the browser stores it, the same section of the gathering list in every other open tab of the same browser SHALL follow without a reload. When the browser refuses to store it, Adunata SHALL keep the choice until the page reloads or another tab stores a choice for that section, also while the organizer visits other pages.

#### Scenario: Year closed in another tab
- **WHEN** the gathering list by date is open in two tabs with 2025 open and an organizer closes 2025 in one of them
- **THEN** 2025 is closed in the other tab too

#### Scenario: Refused year lasts across pages
- **WHEN** the browser refuses to write to the storage of the device and an organizer closes 2025 in the list by date, opens another page and returns to the gathering list
- **THEN** 2025 is still closed
