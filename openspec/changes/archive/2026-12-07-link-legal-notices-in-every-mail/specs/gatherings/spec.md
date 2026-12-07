## MODIFIED Requirements

### Requirement: Cancellation mail content
The HTML part of the mail SHALL show the head of a mail about a gathering with the heading "Cancelled: ", in German "Abgesagt: ", and the title, a day strip with a dashed edge whose every weekday and every number is struck through on its own, then the greeting, the sentence that the gathering does not take place followed by "There is nothing more for you to do.", in German "Du musst nichts weiter tun.", and the sentence about the calendar file. Its plain text part SHALL carry the same content. Both parts SHALL end with the footer that links the privacy notice and the imprint as "Privacy notice and imprint" of `instance-configuration` describes.

#### Scenario: Content of the cancellation mail
- **WHEN** an organizer cancels the gathering "Probenwochenende" at Kloster Drübeck from 12 to 14 March 2027 and a member's language is German
- **THEN** the HTML part shows the German "Kloster Drübeck, März 2027" in italics, the heading "Cancelled: Probenwochenende", in German "Abgesagt: Probenwochenende", a day strip with a dashed edge in which the German "Fr", "12.", "Sa", "13.", "So" and "14." are each struck through on their own, and the German "Freitag, 12. bis Sonntag, 14. März 2027", and both parts read "Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."
- **AND** for a member whose language is English the place line reads "Kloster Drübeck, March 2027", the struck cells "Fri", "12", "Sat", "13", "Sun" and "14" and the date "Friday, March 12 to Sunday, March 14, 2027"

#### Scenario: Legal links in the cancellation mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer cancels a gathering for a member whose language is German
- **THEN** both parts of the cancellation mail end with links labelled "Privacy notice", in German "Datenschutzerklärung", and "Imprint", in German "Impressum", to the two addresses, after the sentence about the calendar file
