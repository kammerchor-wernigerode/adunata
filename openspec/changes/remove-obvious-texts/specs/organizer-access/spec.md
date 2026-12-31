# Spec Delta

## ADDED Requirements

### Requirement: Confirmation of a sign-in link
A sign-in link SHALL open a section with the heading "Confirm sign-in", in German "Anmeldung bestätigen", and the button "Sign in", in German "Anmelden", without a sentence between them. The button SHALL have the focus and the heading as its accessible description.

#### Scenario: Open a sign-in link
- **WHEN** someone opens a sign-in link
- **THEN** the section holds only the heading "Confirm sign-in" and the button "Sign in", the button has the focus, and a screen reader reads "Confirm sign-in" as its description
