# Spec Delta

## ADDED Requirements

### Requirement: Marks in the invitation mail and the reminder mail
The invitation mail and the reminder mail SHALL show the mark of the days in the subject and in the full date below the day strip, and the mark of the places in the place line, in the HTML part and in the text part.

#### Scenario: Invitation with both marks
- **WHEN** Adunata invites a member to "Probenwochenende" at "Harz" from 12 to 14 March 2027 without times and with both marks
- **THEN** the subject reads "Invitation: Probenwochenende, probably March 12–14, 2027", in German "Einladung: Probenwochenende, voraussichtlich 12.–14. März 2027"
- **AND** both parts hold "March 2027, probably Harz" and "Probably Friday, March 12 to Sunday, March 14, 2027", in German "März 2027, voraussichtlich Harz" and "Voraussichtlich Freitag, 12. bis Sonntag, 14. März 2027"

#### Scenario: Reminder with marked days and times
- **WHEN** an organizer reminds a member of "Sectional rehearsal" on 19 June 2027 from 10:00 to 17:00 with marked days
- **THEN** the subject reads "Reminder: Sectional rehearsal, probably Sat, June 19, 2027, 10:00–17:00", in German "Erinnerung: Stimmprobe, voraussichtlich Sa., 19. Juni 2027, 10:00–17:00"
