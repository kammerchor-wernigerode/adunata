# Spec Delta

## ADDED Requirements

### Requirement: State of the overview download per gathering
The alert of a failed download and a running download of the CSV file SHALL belong to one gathering. The overview of another gathering SHALL show no alert of that download and SHALL start its own download on a press, also when the organizer reaches it through the browser history.

#### Scenario: Alert stays with its gathering
- **WHEN** the download of one gathering has failed and the organizer goes through the browser history straight to the overview of another gathering whose data is already loaded
- **THEN** the overview of the other gathering shows no alert "Something went wrong. Try again."

#### Scenario: Press while the download of another gathering runs
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and presses "Download CSV" there
- **THEN** a request for the file of the other gathering goes out at once and the browser saves that file

#### Scenario: Late failure of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the download then fails
- **THEN** the overview of the other gathering shows no alert

### Requirement: Overview download after leaving the overview
A download of the CSV file SHALL go on after the organizer has left its overview, and the browser SHALL save its file. After a return while it runs, a press SHALL start no second download. After a failure, the overview of its gathering SHALL show the alert, also after a return, until the next press that downloads the file or until the client loads anew.

#### Scenario: Late success of the gathering left behind
- **WHEN** the download of one gathering still runs, the organizer goes straight to the overview of another gathering and the server then answers with the file
- **THEN** the browser saves the file of the first gathering under its name and the overview of the other gathering shows no alert

#### Scenario: Return while the download runs
- **WHEN** the download of one gathering still runs, the organizer goes to the overview of another gathering, returns through the browser history and presses "Download CSV" again
- **THEN** no second request goes out and the browser saves one file once the server answers

#### Scenario: Return after a late failure
- **WHEN** the download of one gathering has failed while the organizer was on the overview of another gathering and the organizer returns to the first one
- **THEN** the overview of the first gathering shows "Something went wrong. Try again."

### Requirement: Announcement of a failure after a return
An alert of a failed download that shows from the moment the overview opens SHALL stand in no region with `role="alert"`. The next press that downloads the file SHALL bring the region back before that download can fail, so that a screen reader announces a new failure.

#### Scenario: Alert on the opened overview
- **WHEN** the download of a gathering has failed and the organizer leaves its overview and returns to it
- **THEN** the overview shows the alert and it carries no live role

#### Scenario: New failure after a return
- **WHEN** the overview has opened with the alert, the organizer presses "Download CSV" and the download fails again
- **THEN** the alert shows in a region with `role="alert"` that was there and empty while the download ran

### Requirement: Overview download of another organizer
The alert of a failed download and a running download SHALL belong to the organizer who started it. Another organizer who signs in afterwards without loading the client anew SHALL see no alert of it and SHALL start a download of their own on a press.

#### Scenario: Another organizer signs in
- **WHEN** the download of one organizer has failed, the organizer signs out and another one signs in and opens the overview of the same gathering
- **THEN** the overview shows no alert

### Requirement: Time limit of the overview download
A download of the CSV file that the overview fetches itself and that has not finished 30 seconds after the press SHALL end and count as failed. The limit SHALL NOT apply to a press with Ctrl, Cmd or Shift, which the browser handles. The limit SHALL cover the wait for the answer and the transfer of the whole file. The overview SHALL then show the alert of a failed download and keep its search, filters and rows. The next press on "Download CSV" SHALL start a new download.

#### Scenario: No answer within the limit
- **WHEN** an organizer searches the overview for "Anna", presses "Download CSV" and the server sends no answer within 30 seconds
- **THEN** the browser saves no file, the overview shows "Something went wrong. Try again." as after any other failed download, and it still shows "Anna" in the search and the rows that match it

#### Scenario: File stalls on its way
- **WHEN** an organizer presses "Download CSV", the server starts to send the file and the rest does not arrive within 30 seconds of the press
- **THEN** the browser saves no file and the overview shows the same alert

#### Scenario: Next press after the limit
- **WHEN** a download has ended at the limit, the organizer presses "Download CSV" again and the server answers with the file
- **THEN** a second request goes out, the browser saves the file and the alert is gone
