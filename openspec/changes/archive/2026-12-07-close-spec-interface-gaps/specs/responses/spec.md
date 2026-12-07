## MODIFIED Requirements

### Requirement: Beds
A member who accepts or accepts tentatively SHALL state whether they need beds, offer beds or need none. A member who needs or offers beds SHALL state how many, from 1 to 20. The response form SHALL mark the field for the number of beds and the field for free seats as required whenever it shows them.

#### Scenario: Offer beds
- **WHEN** a member states that they offer two beds
- **THEN** Adunata stores an offer of two beds for that response

#### Scenario: Need without a count
- **WHEN** a member states that they need beds but gives no count
- **THEN** Adunata rejects the response and asks for the count

#### Scenario: Required number fields
- **WHEN** a member chooses to offer beds and to come by car in the response form
- **THEN** the field for the number of beds and the field for free seats both carry the attribute `required`, and leaving one empty shows the form's own message for that field

### Requirement: Calendar file on the response page
The response page SHALL offer the button "Add to calendar", in German "In Kalender eintragen", to a member whose response is accepted or tentative, as long as the last day of the gathering has not passed in the time zone of the instance. It SHALL offer it also when the gathering is cancelled. It SHALL not offer it to a member who declined or has not answered, nor after the gathering has ended. The button SHALL save the file as `gathering.ics`. The hint below the button SHALL be its accessible description.

#### Scenario: Accepted member adds the gathering
- **WHEN** a member who accepted opens the personal link of a gathering that has not ended and presses "Add to calendar"
- **THEN** the browser saves `gathering.ics`, which the route served with the media type `text/calendar; charset=utf-8`

#### Scenario: Hint describes the button
- **WHEN** a screen reader reads the button "Add to calendar"
- **THEN** the button's accessible description is the hint "Your calendar does not follow later changes on its own. A new download replaces the entry."

#### Scenario: Tentative member of a cancelled gathering
- **WHEN** a member who accepted tentatively opens the personal link of a cancelled gathering whose last day has not passed
- **THEN** the page offers "Add to calendar" and the file holds `STATUS:CANCELLED`

#### Scenario: Declined or pending member
- **WHEN** a member who declined or has not answered opens the personal link
- **THEN** the page shows no button and `GET /api/invitation/calendar` with that secret answers 404

#### Scenario: Gathering has ended
- **WHEN** a member who accepted opens the personal link after the last day, cancelled or not
- **THEN** the page shows no button and the route answers 404

#### Scenario: No secret
- **WHEN** `GET /api/invitation/calendar` is called without a valid secret
- **THEN** it answers 404 and the response holds no data of a gathering

### Requirement: Outcome of the remind action
After the server accepts, the dialog SHALL close, the overview SHALL reload and the page SHALL show the number of reminders sent. If the server refuses or fails, the dialog SHALL stay open and name the failure.

#### Scenario: Server accepts
- **WHEN** an organizer confirms and the server accepts one reminder
- **THEN** the dialog closes, the overview reloads and the page shows "One reminder sent.", in German "Eine Erinnerung gesendet."

#### Scenario: Server refuses or fails
- **WHEN** an organizer confirms and the server refuses or fails
- **THEN** the dialog stays open and names the failure
