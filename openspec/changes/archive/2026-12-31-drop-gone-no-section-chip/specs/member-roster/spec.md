# Spec Delta

## ADDED Requirements

### Requirement: Address without the chip that is gone
Once an up-to-date member list shows no chip "No section", in German "Ohne Register", its address SHALL lose the value `none` of the search parameter `sections` and keep every other value. This SHALL replace the entry of the history, send no request for members, organizers or sections, keep the page of the list and leave the focus where it is. When the chip appears again, it SHALL be off until the organizer or an address chooses it.

#### Scenario: Chip disappears on the open list
- **WHEN** an organizer has page 2 of `/members?sections=3,none` open, another organizer deletes the only member without a section, the list reloads and page 2 still exists
- **THEN** the search parameter `sections` of the address reads `3`, the chip of the section with the id 3 is on, the list shows page 2, the history holds as many entries as before, the focus is where it was and Adunata sends no further request `GET /api/members`

#### Scenario: Chip appears again on the open list
- **WHEN** the chip disappeared this way, another organizer adds a member without a section and the list reloads
- **THEN** the chip "No section 1", in German "Ohne Register 1", is off, the search parameter `sections` of the address reads `3` and the list still shows page 2

#### Scenario: Load fails after the chip disappeared
- **WHEN** an organizer on page 2 of `/members?sections=3,none` deletes the only member without a section, a later load of the open list fails so that the page shows no list, and the organizer chooses "Add member", in German "Mitglied hinzufügen", and saves a member without a section while the server answers again
- **THEN** the member list opens with the chip "No section 1", in German "Ohne Register 1", off, the search parameter `sections` of the address reads `3` and the list shows page 2

#### Scenario: Deletion with only this chip on
- **WHEN** an organizer turns on only "No section", in German "Ohne Register", opens the only member without a section and deletes the member
- **THEN** the member list opens, its address is `/members`, no chip is on, the alert about the deletion is shown and has the focus

#### Scenario: Section assigned with only this chip on
- **WHEN** an organizer turns on only "No section", in German "Ohne Register", opens the only member without a section, assigns a section and saves
- **THEN** the member list opens, its address is `/members` and no chip is on

#### Scenario: Chip appears again after the return
- **WHEN** the list returned to `/members` this way, the organizer turned to page 2, and a reload brings a member without a section
- **THEN** the chip "No section 1", in German "Ohne Register 1", is off, the address is `/members` and the list still shows page 2

#### Scenario: Link while every member has a section
- **WHEN** an organizer opens `/members?sections=none` while every member has a section
- **THEN** the address becomes `/members`, no chip is on and the list shows every member

#### Scenario: Other page loads meanwhile
- **WHEN** an organizer on `/members?sections=none` chooses "Gatherings", in German "Treffen", in the header, and the chip "No section", in German "Ohne Register", disappears by a reload before the gathering list shows
- **THEN** the gathering list opens

### Requirement: Address while the member list may be out of date
While the members or sections reload, and after their last reload has failed, the address of the member list SHALL keep the value `none` of the search parameter `sections`, also without the chip "No section", in German "Ohne Register", because the members shown may be out of date.

#### Scenario: Reload brings the chip on the way back
- **WHEN** an organizer steps back to `/members?sections=none` in the browser, the list still shows members who all have a section, and the reload then brings a member without a section
- **THEN** the search parameter `sections` of the address reads `none` during the reload and after it, and the chip "No section 1", in German "Ohne Register 1", is on

#### Scenario: Reload fails on the way back
- **WHEN** an organizer steps back to `/members?sections=none` in the browser, the list still shows members who all have a section, the reload fails and a later "Try again", in German "Erneut versuchen", brings a member without a section
- **THEN** the search parameter `sections` of the address still reads `none`, and the chip "No section 1", in German "Ohne Register 1", is on
