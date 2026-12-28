# Proposal

## Why

Most forms send a value to the server that the client could have refused, so a person learns of a name that is too long or of an empty field only after the request. Issue #669 decides that every form checks its values in the client first. Issue #482 reports that the generated zod schemas, which ADR 0008 names for this check, are unused and hold almost no limit.

## What Changes

- The OpenAPI document names the limits of each request body that it can express. These are the length of a text, the range of a number, the size of a list and a pattern that refuses control characters.
- The forms of a gathering, a member, a project, a section and a response check their values against the generated zod schema of their operation. A form on React Hook Form does so with the resolver for zod of `@hookform/resolvers`, which `client/package.json` already lists. A refused value sends no request and shows its message at the field.
- The settings and the request for a sign-in link keep their own checks, because their request bodies hold no limit that the document can express.
- A rule that the document cannot express stays in the form. The forms of a gathering, a member and a response get the checks of this kind that they lack.
- Client and server count the length of a text the same way, in characters after trimming, as the server does today. zod counts the same way, and a test holds both equal.
- **BREAKING** The server refuses a response whose departure equals its arrival. The form already refuses it.
- After a refused submit, the message of a field goes away once its value is one the client accepts.
- Every required field that is no button tells assistive technology that it is required and the label of every optional field ends in "(optional)", in German "(freiwillig)".

The texts of the messages do not change. The labels of the optional fields gain their ending. Issue #397 owns the texts for reasons that only the server knows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: gains the rules that hold for every form, which are the check before the request, the moment of a field error, the end of a field error after a correction, the required state of a field, the mark of an optional field and how the length of a text counts.
- `projects`: the form of a project checks name and description before it sends them and the label of its description gains "(optional)".
- `member-roster`: the form of a member checks first name, last name and mail address before it sends them.
- `ensemble-sections`: the form of a section checks the name before it sends it.
- `gatherings`: the form of a gathering checks the length of the title, the length and number of the places and the description before it sends them and the legend of the deadline gains "(optional)".
- `responses`: the server refuses a departure equal to the arrival, the number fields carry `aria-required` instead of `required`, and the form checks the step of the times and the comment before it sends them.

## Impact

- Server: the request types of the inbound adapters of Planning, Roster and Participation get limits in their schema. The domain of Participation refuses equal times. `client/openapi.json` changes.
- Client: the generated code under `client/src/api/generated/`, one shared resolver in `client/src/lib/`, the forms of a gathering, a member, a project, a section and a response and the labels of the optional fields in both catalogs.
- API: a request with a departure equal to the arrival gets status 422. No other value that is valid today becomes invalid.
- Dependencies: `zod` and `@hookform/resolvers` get their first use in a form. The tests of the server gain `regex`, which reads the patterns of the document.
- Documentation: the section "Validation and error handling" of the cross-cutting concepts.
- Issues: closes #669 and #482.
