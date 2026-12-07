## MODIFIED Requirements

### Requirement: Response status
An invitation SHALL have one of the statuses pending, accepted, tentative or declined. It SHALL start as pending. A member SHALL be able to choose accepted, tentative or declined. A declined response SHALL have no period, beds, car, free seats or search for a ride, also when it is stored after the deadline, and the database SHALL refuse a declined response that holds one of them.

#### Scenario: Accept
- **WHEN** a member opens the personal link and chooses accepted
- **THEN** Adunata stores the status accepted for that invitation

#### Scenario: Decline
- **WHEN** a member chooses declined
- **THEN** Adunata stores the status declined and clears the period, the beds, the car, the free seats and the search for a ride of that response

#### Scenario: Decline after the deadline clears the car
- **WHEN** the deadline has passed and a member who accepted with a car and 3 free seats declines
- **THEN** the stored response has no car and no free seats

#### Scenario: Decline after the deadline clears the ride
- **WHEN** the deadline has passed and a member who accepted looking for a ride declines
- **THEN** the stored response has `car` null and the database row has `needs_ride` false

#### Scenario: Database refuses a declined ride
- **WHEN** a statement inserts a declined response with `needs_ride` true directly into the database
- **THEN** the database refuses it

### Requirement: Car and free seats
A member who accepts or accepts tentatively SHALL state whether they arrive by car, arrive without a car or look for a ride. The API SHALL carry the answer in the field `car` as `drive`, `none` or `ride`, and as null without a statement. A member who arrives by car SHALL state how many seats are free, not counting the driver, as a whole number from 0 to 8. 0 SHALL still count as a car. Without a car and when looking for a ride the response SHALL hold no count. A response stored before the third answer existed SHALL keep its meaning: without a car it stays without a car and does not look for a ride.

#### Scenario: Car with free seats
- **WHEN** a member accepts and states a car with 3 free seats
- **THEN** Adunata stores `car` `drive` and `freeSeats` 3 for that response

#### Scenario: Full car
- **WHEN** a member accepts tentatively and states a car with 0 free seats
- **THEN** Adunata stores `car` `drive` and `freeSeats` 0

#### Scenario: No car
- **WHEN** a member accepts, states no car and sends `freeSeats` 2
- **THEN** Adunata stores `car` `none` and no count

#### Scenario: Looking for a ride
- **WHEN** a member accepts, chooses "Looking for a ride", in German "Suche Mitfahrgelegenheit", and sends `freeSeats` 2
- **THEN** Adunata stores `car` `ride` and no count

#### Scenario: Database refuses a ride with a car
- **WHEN** a statement sets `car` true and `needs_ride` true on a response directly in the database
- **THEN** the database refuses it

#### Scenario: Coming without an answer
- **WHEN** a member sends `{"status":"accepted","beds":"none"}` without `car`
- **THEN** Adunata answers 422 with `{"errors":[{"field":"car","code":"required"}]}` and the form marks the car question

#### Scenario: Unknown answer
- **WHEN** a member accepts with `car` `true` or `bus`
- **THEN** Adunata answers with a 4xx status and stores nothing

#### Scenario: Car without a count
- **WHEN** a member accepts with `car` `drive` and no `freeSeats`
- **THEN** Adunata answers 422 with the error `required` on the field `freeSeats`

#### Scenario: Count out of range
- **WHEN** a member accepts with `car` `drive` and `freeSeats` 9 or -1
- **THEN** Adunata answers 422 with the error `invalid` on the field `freeSeats` and stores nothing

#### Scenario: Response from before the change
- **WHEN** a member opens the link of an accepted response that has no statement about a car
- **THEN** none of the three choices of the car question is selected, and saving it as accepted without an answer fails with the error `required` on `car`

#### Scenario: Stored response without a car
- **WHEN** the migration runs on a database with an accepted response with `car` false
- **THEN** the API returns `car` `none` for it, and the overview names it "no car", in German "ohne Auto"

#### Scenario: Three answers in the form
- **WHEN** a member chooses Ja in the response form
- **THEN** the car question offers "Yes, by car", in German "Ja, mit dem Auto", "No car", in German "Kein Auto", and "Looking for a ride", in German "Suche Mitfahrgelegenheit", and only "Yes, by car" shows the field for free seats

#### Scenario: Organizer states the car
- **WHEN** an organizer enters an acceptance with a car and 2 free seats for a member
- **THEN** Adunata stores the car and the 2 free seats for that response

#### Scenario: Organizer states a ride
- **WHEN** an organizer opens the form for a member's response
- **THEN** the car question offers the same three answers, and choosing "Looking for a ride" stores `car` `ride`

### Requirement: Confirmation
Adunata SHALL confirm a stored response on the page right away. It SHALL send no mail for a response. The confirmation and the read-only view of a member's own response SHALL show the car with its free seats, that the member arrives without a car or that the member looks for a ride. They SHALL show nothing about a car for a response without a statement about a car, such as a decline.

#### Scenario: Save a response
- **WHEN** a member saves a response while the link is open
- **THEN** the form gives way to a success alert with the heading "Response saved", in German "Antwort gespeichert", which takes the focus, followed by a list of the saved values, the sentence on how long the response can change and the button "Change response", in German "Antwort ändern"

#### Scenario: Confirmation names the period
- **WHEN** a member of a gathering of 3 days saves a period from Friday 18:00 to Sunday 15:00
- **THEN** the list names the period as "Fri 18:00 to Sun 15:00", in German "Fr., 18:00 bis So., 15:00"

#### Scenario: Confirmation names the car
- **WHEN** a member with an English interface saves an acceptance with a car and 3 free seats
- **THEN** the confirmation names the car with 3 free seats

#### Scenario: Confirmation names the ride
- **WHEN** a member saves an acceptance looking for a ride
- **THEN** the list shows under "Car", in German "Auto", the value "Looking for a ride", in German "Suche Mitfahrgelegenheit"

#### Scenario: Return with a stored response
- **WHEN** a member with a stored response opens the link while it is open
- **THEN** the page shows the same list under the heading "Your response", in German "Deine Antwort", without a success alert, and offers "Change response", in German "Antwort ändern"

#### Scenario: Change after the confirmation
- **WHEN** the member presses "Change response", in German "Antwort ändern"
- **THEN** the form appears with every stored value chosen and the focus on the question for the status

#### Scenario: Read-only view names the car
- **WHEN** a member who accepted with a car and 2 free seats opens the personal link after the gathering has begun
- **THEN** the page shows the status and the car with 2 free seats

#### Scenario: Read-only view names the ride
- **WHEN** a member who accepted looking for a ride opens the personal link after the last day
- **THEN** the page reads "Your response: Yes, looking for a ride", in German "Deine Antwort: Ja, sucht Mitfahrt"

### Requirement: Attendees visible to members
On the response page Adunata SHALL show a member the names of everyone invited to the same gathering who accepted or accepted tentatively. The page SHALL list them under the headings "Coming", in German "Dabei", and "Maybe", in German "Vielleicht", each with its count and a list of its own. It SHALL show only counts for declined and pending invitations. It SHALL never show another member's period, beds, car, free seats, search for a ride, comment or mail address.

#### Scenario: Member looks at attendees
- **WHEN** a member opens the personal link of a gathering with three accepted, one tentative and two declined invitations
- **THEN** the page shows "Coming (3)", in German "Dabei (3)", with a list of three names, "Maybe (1)", in German "Vielleicht (1)", with a list of one name and states that two declined

#### Scenario: Own response after saving
- **WHEN** a member accepts and saves
- **THEN** the list under "Coming", in German "Dabei", holds the member's name without a reload

#### Scenario: Comment of another member
- **WHEN** another invited member has added a comment
- **THEN** the page does not show that comment

#### Scenario: Car of another member
- **WHEN** another invited member accepted with a car and 4 free seats
- **THEN** neither the page nor the data the server sends for the personal link holds that car or its free seats

#### Scenario: Ride of another member
- **WHEN** another invited member accepted looking for a ride
- **THEN** neither the page nor the data the server sends for the personal link holds `ride` or any other sign of that search

### Requirement: Car detail in the overview
The car detail SHALL read "car, N free seats", in German "Auto, N Plätze frei", for a member with a car, "no car", in German "ohne Auto", for a member without one and "needs a ride", in German "sucht Mitfahrt", for a member who looks for a ride, and SHALL be left out for a response without a statement. Below the car sentence the summary SHALL read "One member needs a ride.", in German "Ein Mitglied sucht eine Mitfahrt.", or "N members need a ride.", in German "N Mitglieder suchen eine Mitfahrt.", counting the attending members who look for a ride, and SHALL leave the sentence out when nobody does. Members who look for a ride SHALL add to neither the cars nor the free seats.

#### Scenario: Plan rides
- **WHEN** one member arrives by car with 3 free seats, one by car with 0 free seats, one without a car and one accepted response has no statement about a car
- **THEN** the summary reads "2 cars with 3 free seats", in German "2 Autos mit 3 freien Plätzen", the rows read "car, 3 free seats", in German "Auto, 3 Plätze frei", "car, no free seat", in German "Auto, kein Platz frei", and "no car", in German "ohne Auto", the fourth row names no car and the summary holds no sentence about rides

#### Scenario: Demand next to supply
- **WHEN** one member arrives by car with 3 free seats and two attending members look for a ride
- **THEN** the summary reads "One car with 3 free seats." and "2 members need a ride.", in German "2 Mitglieder suchen eine Mitfahrt.", the totals of the API hold `cars` 1, `freeSeats` 3 and `rides` 2, and the two rows read "needs a ride", in German "sucht Mitfahrt"

### Requirement: Search and filters of the overview
The overview SHALL offer a search field that keeps the rows whose first or last name contains the term, ignoring case. Next to the status chips it SHALL offer the chips "Needs beds N", in German "Braucht Betten N", and "Offers beds N", in German "Bietet Betten N", in the group "Beds", in German "Betten", and "With car N", in German "Mit Auto N", "Without car N", in German "Ohne Auto N", and "Needs a ride N", in German "Sucht Mitfahrt N", in the group "Car", in German "Auto", which switch on and off on their own. "Without car" SHALL keep only members without a car who do not look for a ride.

#### Scenario: Search by name
- **WHEN** an organizer types "berg" into the search
- **THEN** the list shows "Anna Bergmann" and no member whose name lacks "berg"

#### Scenario: Filter members who need a ride
- **WHEN** two members look for a ride, one has no car and one has a car, and an organizer turns on "Needs a ride", in German "Sucht Mitfahrt"
- **THEN** the chip reads "Needs a ride 2", "Without car" reads 1, and the list shows only the two members who look for a ride

#### Scenario: Ride and car together
- **WHEN** the organizer then also turns on "With car", in German "Mit Auto"
- **THEN** the list shows the two members who look for a ride and the member with a car

### Requirement: Columns of the CSV file
The file SHALL have the columns last name, first name, status, arrival, departure, beds needed, beds offered, free seats, seats needed and comment, in this order. Each cell SHALL hold one plain value. Arrival and departure SHALL be wall-clock times of the instance in the form `YYYY-MM-DD HH:MM` in every language, and empty when the member stated none. Beds needed and beds offered SHALL be whole numbers, and empty when the response neither needs nor offers beds. Seats needed SHALL hold `1` for a member who looks for a ride and be empty otherwise.

#### Scenario: Member needs beds
- **WHEN** Anna Becker accepted, arrives on 14 March 2027 at 18:00, leaves on 16 March 2027 at 15:00, needs 2 beds, has no car and commented "vegan"
- **THEN** her row in English reads `Becker,Anna,Accepted,2027-03-14 18:00,2027-03-16 15:00,2,,,,vegan`

#### Scenario: Member offers beds
- **WHEN** a member accepted and offers 3 beds
- **THEN** the beds needed cell of the row is empty and the beds offered cell holds `3`

#### Scenario: Full car
- **WHEN** a member accepted with a car and 0 free seats
- **THEN** the free seats cell holds `0` and the seats needed cell is empty

#### Scenario: Member looks for a ride
- **WHEN** a member accepted looking for a ride
- **THEN** the free seats cell is empty and the seats needed cell holds `1`

#### Scenario: Pending invitation
- **WHEN** a member has not answered
- **THEN** the row holds the names, the status Pending and empty cells otherwise

#### Scenario: Only an arrival stated
- **WHEN** a member stated an arrival on 14 March 2027 at 18:00 and no departure
- **THEN** the arrival cell holds `2027-03-14 18:00` and the departure cell is empty

### Requirement: Language of the CSV file
The column headings and the status values of the file SHALL be in the language that the request names, which the client sets to the language of its interface. For a missing or unsupported language the file SHALL be in English.

#### Scenario: German interface
- **WHEN** an organizer with a German interface downloads the file
- **THEN** the heading row reads `Nachname,Vorname,Status,Ankunft,Abreise,Betten gesucht,Betten angeboten,Freie Plätze,Plätze gesucht,Kommentar` and an accepted invitation has the status `Zugesagt`

#### Scenario: English interface
- **WHEN** an organizer with an English interface downloads the file
- **THEN** the heading row reads `Last name,First name,Status,Arrival,Departure,Beds needed,Beds offered,Free seats,Seats needed,Comment`

#### Scenario: Unsupported language
- **WHEN** the request names the language `fr`
- **THEN** the headings and statuses are in English
