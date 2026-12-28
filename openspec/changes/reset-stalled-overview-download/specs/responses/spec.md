# Spec Delta

## ADDED Requirements

### Requirement: State of the overview download per gathering
The alert of a failed download and a running download of the CSV file SHALL belong to the visit to the overview of one gathering. The overview of another gathering SHALL start without both, also when the organizer reaches it through the browser history. A download that ends after the organizer has left its overview SHALL show no alert on another overview. If it succeeds, the browser SHALL still save its file.

#### Scenario: Alert stays with its gathering
- **WHEN** the download of one gathering has failed and the organizer goes through the browser history straight to the overview of another gathering whose data is already loaded
- **THEN** the overview of the other gathering shows no alert "Something went wrong. Try again."

#### Scenario: Press while the download of another gathering runs
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and presses "Download CSV" there
- **THEN** a request for the file of the other gathering goes out at once and the browser saves that file

#### Scenario: Late failure of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the download then fails
- **THEN** the overview of the other gathering shows no alert

#### Scenario: Late success of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the server then answers with the file
- **THEN** the browser saves the file of the first gathering under its name and the overview of the other gathering shows no alert

### Requirement: Time limit of the overview download
A download of the CSV file from the overview that has not finished 30 seconds after the press SHALL end and count as failed. The limit SHALL cover the wait for the answer and the transfer of the whole file. The overview SHALL then show the alert of a failed download and keep its search, filters and rows. The next press on "Download CSV" SHALL start a new download.

#### Scenario: No answer within the limit
- **WHEN** an organizer searches the overview for "Anna", presses "Download CSV" and the server sends no answer within 30 seconds
- **THEN** the browser saves no file, the overview shows "Something went wrong. Try again." as after any other failed download, and it still shows "Anna" in the search and the rows that match it

#### Scenario: File stalls on its way
- **WHEN** an organizer presses "Download CSV", the server starts to send the file and the rest does not arrive within 30 seconds of the press
- **THEN** the browser saves no file and the overview shows the same alert

#### Scenario: Next press after the limit
- **WHEN** a download has ended at the limit, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** a second request goes out, the browser saves the file and the alert is gone
