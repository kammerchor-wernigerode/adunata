## ADDED Requirements

### Requirement: Overview locked while a gathering is deleted
While the withdraw period of "Delete gathering" runs, whether the time runs or stands, and while its request is under way on the open page, every button, field and select of the overview of the gathering outside the section "Delete gathering" SHALL be disabled. The lock SHALL end when the deletion is withdrawn or fails. It SHALL hold only for the gathering whose period runs. Links that leave the page SHALL stay, because leaving withdraws the deletion.

#### Scenario: Actions disabled during the period
- **WHEN** an organizer presses "Delete gathering" on the overview of an open gathering with a notified invitation, a not notified invitation, a pending member to remind, a row with a failed mail and a member taken out
- **THEN** "Cancel gathering", in German "Treffen absagen", the button that notifies members such as "Notify one member", the button that reminds members such as "Remind one member", "Resend" in the row and "Take back" in the list of members taken out are disabled, and so are search, filters, sort and grouping

#### Scenario: Open question of the cancellation
- **WHEN** an organizer presses "Cancel gathering", then "Delete gathering" while the question of the cancellation stands open, and presses the confirming "Cancel gathering" of the question
- **THEN** the confirming button is disabled, no request `POST` to cancel goes out, and after ten seconds only the request `DELETE /api/gatherings/{id}` goes out

#### Scenario: Locked while the time stands
- **WHEN** an organizer presses "Delete gathering" and then "Pause the time"
- **THEN** "Cancel gathering" stays disabled

#### Scenario: Lock ends with a withdrawal
- **WHEN** an organizer presses "Delete gathering" and then "Withdraw deletion" within ten seconds
- **THEN** "Cancel gathering" and the other actions of the overview are enabled again

#### Scenario: Lock ends with a failed deletion
- **WHEN** the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected` and "Cancel gathering" and the other actions of the overview are enabled again

#### Scenario: Another gathering is not locked
- **WHEN** an organizer presses "Delete gathering" on the overview of one gathering and opens another gathering within ten seconds
- **THEN** no request to delete goes out and "Cancel gathering" and the other actions of the other gathering are enabled

#### Scenario: Return while the request is under way
- **WHEN** the request to delete a gathering is still under way and the organizer opens another gathering and returns
- **THEN** "Cancel gathering" is enabled, because the lock belonged to the page that was left

#### Scenario: Failure of an earlier visit during a new period
- **WHEN** after that return the organizer presses "Delete gathering" again and the earlier request then fails
- **THEN** "Cancel gathering" stays disabled

### Requirement: Warning while the rows of the overview are gone
While the withdraw period of "Delete gathering" runs, the section SHALL keep its warning and its withdraw button also when the rows of the overview are no longer known. The sentence of consequence SHALL follow the rows while they are known and SHALL stay as it last read while they are gone. When the page cannot show the gathering at all, the deletion SHALL be withdrawn, so no deletion goes out without a visible way to withdraw it.

#### Scenario: Rows go during the period
- **WHEN** an organizer presses "Delete gathering" on an open gathering "Probenwochenende" with 12 notified invitations and the data of the overview is removed from the client within the ten seconds
- **THEN** the warning still reads "Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards. 12 members get the cancellation mail. All responses are lost." and "Withdraw deletion" still stands, and pressing it sends no request to delete

#### Scenario: Gathering goes during the period
- **WHEN** an organizer presses "Delete gathering" and the gathering itself answers 401 on a new load within the ten seconds, so the page no longer shows it
- **THEN** no request to delete goes out, also after 15 seconds

#### Scenario: Gathering cancelled during the period
- **WHEN** an organizer presses "Delete gathering" on an open gathering "Probenwochenende" with 12 notified invitations and the gathering is cancelled within the ten seconds
- **THEN** the warning reads "Probenwochenende will be deleted shortly. Press the button again to withdraw it. The list of gatherings opens afterwards." without the sentence about the cancellation mail

### Requirement: Section after the period while the rows of the overview are gone
Once the rows of the overview were known, the section "Delete gathering" SHALL stay after the withdraw period also when the rows are no longer known. It SHALL keep the last sentence of consequence it knew, so a withdrawal and a failed deletion stay visible, and a new period SHALL start with that sentence.

#### Scenario: Withdrawal while the rows are gone
- **WHEN** an organizer presses "Delete gathering" on an open gathering "Probenwochenende" with 12 notified invitations, the data of the overview is removed from the client, and the organizer presses "Withdraw deletion" within ten seconds
- **THEN** no request to delete goes out, the status region reads "Probenwochenende stays.", and pressing "Delete gathering" again shows the warning with "12 members get the cancellation mail. All responses are lost."

#### Scenario: Failure while the rows are gone
- **WHEN** an organizer presses "Delete gathering", the data of the overview is removed from the client within the ten seconds, and the server answers the deletion with status 500
- **THEN** the section shows the text of `error-unexpected`

### Requirement: Back after deleting a gathering
After the deletion of a gathering the gathering list SHALL take the place of the overview in the history of the browser, so "Back" leads to the page before the overview and never requests the deleted gathering.

#### Scenario: Back after the deletion
- **WHEN** an organizer opens the gathering Probenwochenende from the page of a project, deletes it, and goes back in the browser from the gathering list that opens
- **THEN** the page of the project opens, no request `GET /api/gatherings/{id}` for the deleted gathering goes out after the deletion and no error page appears

### Requirement: Long title in the texts of deleting a gathering
The warning of the withdraw period and the message after a withdrawal of the deletion of a gathering SHALL wrap a title without spaces inside the page.

#### Scenario: Title of 100 characters
- **WHEN** an organizer presses "Delete gathering" on the overview of a gathering whose title has 100 characters without spaces, shown at 390 px with text at 200 %, and then "Withdraw deletion"
- **THEN** the warning and then the message "<title> stays." show the whole title inside the page, each carries the class `wrap-anywhere`, and the page scrolls only vertically
