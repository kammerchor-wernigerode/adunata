# Spec Delta

## MODIFIED Requirements

### Requirement: Text of the question about a shorter period
The question about a shorter retention period SHALL have the title "Delete data earlier?", in German "Daten früher löschen?", and a description that names the data. When only the period of the comments gets shorter, it SHALL read "Comments on past gatherings are then deleted earlier. Deleted data does not come back.", in German "Kommentare zu vergangenen Treffen werden dann früher gelöscht. Gelöschte Daten kommen nicht zurück." Its confirming button SHALL read "Save", in German "Speichern".

#### Scenario: Open question
- **WHEN** an organizer with an English interface shortens the period of the comments and presses "Save"
- **THEN** a dialog with the role `alertdialog` shows this title, this description and the buttons "Back" and "Save"

### Requirement: Question about the responses
When the period of the responses gets shorter, alone or with the one of the comments, the description SHALL read "Invitations, responses and comments of past gatherings are then deleted earlier, and also shortlists, line-ups, links and mails of past projects. Deleted data does not come back.", in German "Einladungen, Rückmeldungen und Kommentare vergangener Treffen werden dann früher gelöscht, ebenso Vorgemerkte, Listen der Mitwirkenden, Links und Mails vergangener Projekte. Gelöschte Daten kommen nicht zurück."

#### Scenario: Data of projects
- **WHEN** an organizer shortens both periods and presses "Save"
- **THEN** the question names the shortlists, line-ups, links and mails of past projects
