# Spec Delta

## MODIFIED Requirements

### Requirement: Overview as a CSV file
Adunata SHALL let an organizer download the overview of a gathering as a CSV file. The file SHALL hold a heading row and one row per invitation of the gathering, in the order of the overview, whatever status filter the page shows. It SHALL hold no row of totals. A failed download SHALL leave the page as it is, unless the session has ended. Without an organizer session the download SHALL fail with 401, and for an unknown gathering with 404.

#### Scenario: Every invitation
- **WHEN** an organizer filters the overview of a gathering with three invitations by pending and downloads the file
- **THEN** the file holds the heading row and three rows, one per invitation, and no row of totals

#### Scenario: Gathering without invitations
- **WHEN** an organizer downloads the file of a gathering without invitations
- **THEN** the file holds only the heading row

#### Scenario: No session
- **WHEN** a request without an organizer session asks for the file of a gathering
- **THEN** Adunata answers 401 and sends no file

#### Scenario: Unknown gathering
- **WHEN** an organizer asks for the file of a gathering that does not exist
- **THEN** Adunata answers 404

#### Scenario: Session expired while the overview is open
- **WHEN** an organizer searches the overview for "Anna", the session expires and the organizer presses "Download CSV"
- **THEN** the browser saves no file and the sign-in page opens

#### Scenario: Gathering deleted while the overview is open
- **WHEN** another organizer deletes the gathering while its overview is open and the organizer presses "Download CSV"
- **THEN** the browser saves no file, the address stays the same, and the overview still shows its rows

### Requirement: Alert after a failed download of the overview
When the download of the CSV file fails, the overview SHALL show the text that "Text of a failed action" of `user-interface` gives, as an `Alert` of the kind error directly below the link and its notice. The next press that downloads the file SHALL remove the alert.

#### Scenario: Refused download
- **WHEN** an organizer presses "Download CSV" and the server answers with 500
- **THEN** the region with `role="alert"` below the link shows "Adunata could not do this. If it happens again, tell the operator the error {id}." as an `Alert` of the kind error

#### Scenario: Success after a failure
- **WHEN** the overview shows the alert, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** the browser saves the file and the alert is gone

#### Scenario: Failure with the keyboard
- **WHEN** an organizer moves the focus to "Download CSV", presses Enter and the download fails
- **THEN** the alert shows and the focus is still on "Download CSV"

#### Scenario: Download for a deleted gathering
- **WHEN** an organizer presses "Download CSV" and the server answers with 404
- **THEN** the region with `role="alert"` below the link shows "This gathering no longer exists.", in German "Dieses Treffen gibt es nicht mehr.", as an `Alert` of the kind error

#### Scenario: Download after the session ended
- **WHEN** an organizer presses "Download CSV" and the server answers with 401
- **THEN** the sign-in page opens and the region with `role="alert"` below the link stays empty

### Requirement: Answers that count as a failed download of the overview
Any answer other than the file and a missing answer SHALL count as a failure of the download of the CSV file. After an answer with status 401, "Failure after the session ended" of `user-interface` SHALL apply instead.

#### Scenario: No connection
- **WHEN** an organizer presses "Download CSV" and the request gets no answer
- **THEN** the overview stays and shows the alert of a failed download

#### Scenario: Answer without a file
- **WHEN** an organizer presses "Download CSV" and the answer has status 200 but names no file, as the sign-in page of a proxy does
- **THEN** the browser saves no file and the overview shows the alert of a failed download

### Requirement: Overview download after leaving the overview
A download of the CSV file SHALL go on after the organizer has left its overview, and the browser SHALL save its file. After a return while it runs, a press SHALL start no second download. After a failure, the overview of its gathering SHALL show the alert, also after a return, until the next press that downloads the file or until the client loads anew. After an answer with status 401 no alert SHALL show, also not after a new sign-in.

#### Scenario: Late success of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the server then answers with the file
- **THEN** the browser saves the file of the first gathering under its name and the overview of the other gathering shows no alert

#### Scenario: Return while the download runs
- **WHEN** the download of one gathering still runs, the organizer goes to the overview of another gathering, returns through the browser history and presses "Download CSV" again
- **THEN** no second request goes out and the browser saves one file once the server answers

#### Scenario: Return after a late failure
- **WHEN** the download of one gathering has failed with status 500 while the organizer was on the overview of another gathering and the organizer returns to the first one
- **THEN** the overview of the first gathering shows "Adunata could not do this. If it happens again, tell the operator the error {id}."

#### Scenario: Session ended after leaving the overview
- **WHEN** the download still runs, the organizer opens the list of members, the server answers the download with status 401 and the organizer signs in again in the same tab
- **THEN** the sign-in page opened, the list of members opens after signing in, and the overview of the gathering shows no alert
