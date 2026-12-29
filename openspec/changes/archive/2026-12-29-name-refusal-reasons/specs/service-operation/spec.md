# Spec Delta

## ADDED Requirements

### Requirement: Answer to a request that Adunata cannot read
When the API refuses a request before a use case runs, because the body or a part of the address does not have the expected form, Adunata SHALL answer with the status of that refusal and the JSON body `{"errors":[]}`. The answer SHALL hold no detail of the software.

#### Scenario: Body with a wrong type
- **WHEN** a signed-in organizer sends `POST /api/gatherings` with a number as `title`
- **THEN** Adunata answers with status 422, the content type `application/json` and the body `{"errors":[]}` and stores nothing

#### Scenario: Body that is no JSON
- **WHEN** a signed-in organizer sends `POST /api/projects` with the content type `application/json` and the body `{`
- **THEN** Adunata answers with status 400 and the body `{"errors":[]}`

#### Scenario: Refusal by a rule
- **WHEN** a signed-in organizer sends a project with an empty name
- **THEN** Adunata answers with status 422 and names the field `name` with the code `required`
