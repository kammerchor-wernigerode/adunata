# Spec Delta

## MODIFIED Requirements

### Requirement: Period of presence
A member who accepts or accepts tentatively SHALL be able to state when they arrive and when they leave, in steps of 30 minutes within the span of the gathering. The departure SHALL lie after the arrival. Without a stated period Adunata SHALL treat the member as present for the whole gathering. Adunata SHALL show these times in the time zone of the instance, which the operator configures.

#### Scenario: Times in the time zone of the instance
- **WHEN** the instance runs in the time zone Europe/Berlin and a member arrives on 14 March 2027 at 18:00 local time
- **THEN** the form and the overview show 18:00, whatever time zone the browser or the server uses

#### Scenario: Time between the steps
- **WHEN** a member sends an arrival at 18:10
- **THEN** Adunata rejects the response and marks the arrival as invalid

#### Scenario: No period stated
- **WHEN** a member accepts without stating a period
- **THEN** organizers see the member as present from the first to the last day

#### Scenario: Period outside the gathering
- **WHEN** a member enters an arrival before the first day of the gathering
- **THEN** Adunata rejects the response and marks the arrival as invalid

#### Scenario: Leave before arrival
- **WHEN** a member enters a departure that lies before the arrival
- **THEN** Adunata rejects the response and marks the departure as invalid

#### Scenario: Leave at the time of arrival
- **WHEN** a request states the arrival and the departure as 14 March 2027 at 18:00
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and stores nothing

#### Scenario: Stored response with equal times
- **WHEN** a stored response has an arrival and a departure at the same time and the member opens the response page
- **THEN** the page shows both times

#### Scenario: Stored equal times saved again
- **WHEN** a request saves a response whose stored arrival and departure are equal without changing either time
- **THEN** Adunata answers with status 422, names the field of the departure with the code `beforeArrival` and keeps the stored response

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
- **THEN** the field for the number of beds and the field for free seats both carry `aria-required="true"` and no attribute `required`, and leaving one empty shows the form's own message for that field

## ADDED Requirements

### Requirement: Check of the times of a response in the client
The response form SHALL refuse an arrival or a departure whose minute is neither 00 nor 30 before it sends anything. The field SHALL then show the message that the form shows when the server refuses that time with the code `invalid`.

#### Scenario: Time between the steps
- **WHEN** a member enters the arrival 18:10 and presses "Save response", in German "Antwort speichern"
- **THEN** Adunata sends no request, the field of the arrival has `aria-invalid="true"` and the focus and shows the message for an invalid arrival

#### Scenario: Time on a step
- **WHEN** a member enters the arrival 18:30 and every other answer is complete
- **THEN** the form sends the response

### Requirement: Check of the comment in the client
The response form SHALL refuse a comment that holds a control character other than a line break or a tab before it sends anything. The field of the comment SHALL take no more than the server accepts.

#### Scenario: Comment at the limit with characters outside the Basic Multilingual Plane
- **WHEN** a member fills the comment with the character U+1D11E until the field takes no more and presses "Save response"
- **THEN** the field holds 1000 of them, the form sends the response and the server stores the comment

#### Scenario: Control character in the comment
- **WHEN** a member pastes a comment that holds the character U+0007 and presses "Save response"
- **THEN** Adunata sends no request and the field shows the message that the form shows when the server refuses the comment with the code `invalid`

#### Scenario: Line break in the comment
- **WHEN** a member enters a comment of two lines
- **THEN** the form sends the response
