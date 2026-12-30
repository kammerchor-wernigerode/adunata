# Spec Delta

## ADDED Requirements

### Requirement: Names in German texts
A German text SHALL never put the name of a gathering, a project, a section or a place directly behind a preposition or an article, because the name decides the form of both and Adunata does not know its gender. The name SHALL stand alone, start a sentence, follow a colon or follow a fixed word as "Fixed word before a name" says. Names of people are exempt.

#### Scenario: Neuter name of a project
- **WHEN** Adunata asks a German-speaking member to take part in the project "Weihnachtsoratorium"
- **THEN** the request reads "we are asking whether you take part in Weihnachtsoratorium.", in German "wir fragen dich, ob du im Projekt Weihnachtsoratorium mitwirkst."

#### Scenario: Names in the German catalog
- **WHEN** someone reads each text of the German catalog that holds the name of a gathering, a project, a section or a place
- **THEN** in none of them the word directly before the name is a preposition or an article

#### Scenario: Name of a person
- **WHEN** an organizer with a German interface sends the reminder of a project to Clara Grün again
- **THEN** the notice reads "Reminder sent to Clara Grün.", in German "Erinnerung an Clara Grün gesendet."

### Requirement: Fixed word before a name
Where a German sentence needs a preposition or an article before the name of a gathering, a project or a section, a fixed word SHALL stand between them and carry the grammar: "gathering", in German "Treffen", "project", in German "Projekt", or "section", in German "Register". Before several names the fixed word SHALL stand in the plural.

#### Scenario: Name of a gathering
- **WHEN** a German-speaking member opens the card of the gathering "Generalprobe" on the page behind the link to a project
- **THEN** the question reads "Are you coming to Generalprobe?", in German "Kommst du zum Treffen Generalprobe?"

#### Scenario: Name of a section
- **WHEN** an organizer with a German interface opens the form of a section and Ben is in the section "Alt"
- **THEN** the row of Ben ends with "in Alt", in German "im Register Alt"

#### Scenario: One and several projects
- **WHEN** a gathering of one project also lies in "Passion", and another one also lies in "Johannes" and "Passion"
- **THEN** their rows read "also in Passion", in German "auch im Projekt Passion", and "also in Johannes and Passion", in German "auch in den Projekten Johannes und Passion"

### Requirement: Places in German texts
In a German text a place SHALL stand alone or behind a colon, because no fixed word fits every place.

#### Scenario: Place behind a colon
- **WHEN** a gathering moves to "Harz" and Adunata sends the mail about the change to a German-speaking member
- **THEN** its preheader names the place as "New place: Harz.", in German "Neuer Ort: Harz."

#### Scenario: Cancellation mail
- **WHEN** an organizer cancels "Probenwochenende" at "Harz" from 12 to 14 March 2027 and a member's language is German
- **THEN** the head of the mail shows the place, and the sentence below the greeting, which names it only in English, reads "Probenwochenende in Harz, March 12–14, 2027, does not take place. There is nothing more for you to do.", in German "Probenwochenende, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun."

### Requirement: Names in German subjects
In the German subject of a mail the name of a gathering or a project SHALL stand alone or behind a colon without a fixed word, so that the subject stays short.

#### Scenario: Reminder of a project
- **WHEN** Adunata sends the reminder of the project "Weihnachtsoratorium" with two open gatherings to a German-speaking member
- **THEN** the subject reads "Your gatherings in Weihnachtsoratorium: 2 open", in German "Erinnerung: Weihnachtsoratorium, 2 Treffen offen"
