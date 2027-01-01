# Proposal

## Why

A member who opens the form through the mail sees "Yes", in German "Ja", with a filled circle, while the circles of the other two answers are only outlined. So "Yes" looks chosen although nothing is chosen yet. The member may leave without an answer.

## What Changes

- Before a choice, the signs of all three answers in the response form are outlined and have the same weight.
- The circle of the chosen answer is filled with the primary colour, for "Yes", "Maybe" and "No", in German "Ja", "Vielleicht" and "Nein", alike.
- The button "I decline", in German "Ich sage ab", which replaces the three answers after the deadline, fills its circle in the same way while it is pressed.

The signs in lists, summaries and every other place that states a status stay as they are. The surface, the edge and the bar of a chosen option stay too.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Status signs" covers only places that state a status. A new requirement describes the signs of the answers in the response form.

## Impact

- Client: `client/src/participation/ResponseForm.tsx`, which the personal link, the page of a project for members and the page where an organizer records a response share. Two end-to-end tests in `client/e2e/project.e2e.ts`.
- No change of the server, the API, the texts or the dependencies.
