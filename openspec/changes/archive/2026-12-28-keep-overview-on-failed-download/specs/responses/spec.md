# Spec Delta

## MODIFIED Requirements

### Requirement: Overview as a CSV file
Adunata SHALL let an organizer download the overview of a gathering as a CSV file. The file SHALL hold a heading row and one row per invitation of the gathering, in the order of the overview, whatever status filter the page shows. It SHALL hold no row of totals. A failed download SHALL leave the page as it is. Without an organizer session the download SHALL fail with 401, and for an unknown gathering with 404.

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
- **THEN** the browser saves no file, the address stays the same, and the overview still shows "Anna" in the search and the rows that match it

#### Scenario: Gathering deleted while the overview is open
- **WHEN** another organizer deletes the gathering while its overview is open and the organizer presses "Download CSV"
- **THEN** the browser saves no file, the address stays the same, and the overview still shows its rows

## ADDED Requirements

### Requirement: Alert after a failed download of the overview
When the download of the CSV file fails, the overview SHALL show "Something went wrong. Try again.", in German "Etwas ist schiefgegangen. Versuch es noch einmal.", as an `Alert` of the kind error directly below the link and its notice. An alert that appears while the overview is open SHALL stand in a region with `role="alert"` that exists before the failure. For an alert that shows from the moment the overview opens, the requirement "Announcement of a failure after a return" applies instead. Any answer other than the file and a missing answer SHALL count as a failure. The next press that downloads the file SHALL remove the alert.

#### Scenario: Refused download
- **WHEN** an organizer presses "Download CSV" and the server answers with 401, 404 or 500
- **THEN** the region with `role="alert"` below the link shows "Something went wrong. Try again." as an `Alert` of the kind error

#### Scenario: No connection
- **WHEN** an organizer presses "Download CSV" and the request gets no answer
- **THEN** the overview stays and shows the same alert

#### Scenario: Answer without a file
- **WHEN** an organizer presses "Download CSV" and the answer has status 200 but names no file, as the sign-in page of a proxy does
- **THEN** the browser saves no file and the overview shows the same alert

#### Scenario: Success after a failure
- **WHEN** the overview shows the alert, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** the browser saves the file and the alert is gone

#### Scenario: Failure with the keyboard
- **WHEN** an organizer moves the focus to "Download CSV", presses Enter and the download fails
- **THEN** the alert shows and the focus is still on "Download CSV"

### Requirement: One download of the overview at a time
A press on "Download CSV" while its download runs SHALL start no second download.

#### Scenario: Second press while the download runs
- **WHEN** an organizer presses "Download CSV" twice before the server answers
- **THEN** exactly one request for the file goes out and the browser saves one file

### Requirement: Press on the download link with a modifier key
A press on "Download CSV" with Ctrl, Cmd or Shift SHALL do what the browser does with any other link. The overview SHALL then fetch no file itself and show no new alert. An alert of an earlier failure SHALL stay as it is.

#### Scenario: New tab
- **WHEN** an organizer presses "Download CSV" with the key that opens a link in a new tab
- **THEN** the browser opens the address of the file in a new tab and the overview stays as it is

#### Scenario: Modifier key after a failure
- **WHEN** the overview shows the alert of a failed download and the organizer presses "Download CSV" with Ctrl, Cmd or Shift
- **THEN** the alert still shows and the overview requests no file
