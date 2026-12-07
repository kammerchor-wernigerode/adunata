## MODIFIED Requirements

### Requirement: Sign-in mail
The sign-in mail SHALL be written in the language of the organizer. Its HTML part SHALL show the subject as a heading, the greeting, the sentence that the link works once within one hour followed by the sentence of the sent state to open it on the device the organizer wants to work on, the button "Sign in to Adunata", in German "Bei Adunata anmelden", with the sign-in link and the sentence to ignore the mail when no sign-in was requested. It SHALL show no place and no day strip. Both parts SHALL end with the footer that links the privacy notice and the imprint as "Privacy notice and imprint" of `instance-configuration` describes.

#### Scenario: Content of the sign-in mail
- **WHEN** an organizer whose language is German requests a sign-in link
- **THEN** the HTML part shows the heading "Your sign-in link for Adunata", in German "Dein Anmeldelink für Adunata", reads "open this link within one hour to sign in to Adunata. It works once. Open it on the device you want to work on.", in German "öffne diesen Link innerhalb einer Stunde, um dich bei Adunata anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.", and "If you did not ask to sign in, ignore this mail.", in German "Wenn du keine Anmeldung angefordert hast, ignoriere diese Mail.", holds a link with the label "Sign in to Adunata", in German "Bei Adunata anmelden", whose target is the sign-in link and holds no day strip

#### Scenario: Legal links in the sign-in mail
- **WHEN** the operator set the address of a privacy notice and of an imprint and an organizer whose language is English requests a sign-in link
- **THEN** both parts of the sign-in mail end with links labelled "Privacy notice" and "Imprint" to the two addresses, after the sentence to ignore the mail
