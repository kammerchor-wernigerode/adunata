## MODIFIED Requirements

### Requirement: Notice during the withdraw period
Below the button a warning alert with `role="status"` SHALL say that the member will be deleted shortly, that pressing the button again withdraws it and that the member list loads afterwards. While the time stands, its first sentence SHALL instead say that the member is not deleted while the time stands still, and the other sentences SHALL stay. It SHALL name no number of seconds and SHALL not be announced every second. In forced colours the bar SHALL disappear. While the operating system asks for reduced motion, the bar SHALL not move and the number SHALL still count.

#### Scenario: Period to withdraw
- **WHEN** an organizer presses "Delete member", in German "Mitglied löschen", on the form of Anna Bergmann
- **THEN** no request to delete goes out, the button has the accessible name "Withdraw deletion", in German "Löschen widerrufen", and a warning alert says "Anna Bergmann will be deleted shortly. Press the button again to withdraw it. The member list opens afterwards.", in German "Anna Bergmann wird gleich gelöscht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

#### Scenario: Time stands
- **WHEN** the organizer then presses "Pause the time", in German "Zeit anhalten"
- **THEN** the warning alert says "Anna Bergmann is not deleted while the time stands still. Press the button again to withdraw it. The member list opens afterwards.", in German "Anna Bergmann wird nicht gelöscht, solange die Zeit steht. Drücke den Knopf noch einmal, um das zu widerrufen. Danach geht es zur Mitgliederliste."

#### Scenario: Time runs again
- **WHEN** the organizer then presses "Let the time run", in German "Zeit weiterlaufen lassen"
- **THEN** the warning alert says "Anna Bergmann will be deleted shortly. Press the button again to withdraw it. The member list opens afterwards." again

### Requirement: Section in the form of a member
The form of a new and of an existing member SHALL offer the select "Section" after the language. Its first option SHALL be "No section" and the sections SHALL follow in their order. The select SHALL carry no hint. While no section exists, the form SHALL hide the field and save the member without a section. When the server refuses the section with the code `invalid`, the field SHALL say "This section no longer exists. Choose another one."

#### Scenario: German texts
- **WHEN** the language of the organizer is German and the form of a member is open
- **THEN** the select reads "Section", in German "Register", and its first option "No section", in German "Kein Register"
- **AND** a refused section reads "This section no longer exists. Choose another one.", in German "Dieses Register gibt es nicht mehr. Wähle ein anderes."

#### Scenario: Choose a section
- **WHEN** the sections are Soprano, Alto, Tenor and Bass and an organizer opens the form of a member
- **THEN** the select "Section" follows the language with the options "No section", "Soprano", "Alto", "Tenor" and "Bass", has no hint below it and no `aria-describedby` while it has no error, and saving with "Alto" chosen stores the member in Alto

#### Scenario: Remove the section
- **WHEN** an organizer chooses "No section" on the form of a member of Alto and saves
- **THEN** the member has no section

#### Scenario: No sections
- **WHEN** no section exists and an organizer opens the form of a new member
- **THEN** the form shows no field "Section"

#### Scenario: Section deleted meanwhile
- **WHEN** an organizer saves a member with a section that another organizer deleted after the form loaded
- **THEN** the field "Section" shows "This section no longer exists. Choose another one." and the member keeps its stored section
