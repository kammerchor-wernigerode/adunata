# Spec Delta

## MODIFIED Requirements

### Requirement: Domain outside ASCII in the request for a sign-in link
The request for a sign-in link SHALL also count an address as incomplete when the conversion of international domains does not turn its domain into a host name of letters, digits, hyphens and dots without an empty part. It SHALL count an address as incomplete too when a part of its domain between dots, as typed, starts or ends with a hyphen.

#### Scenario: Full-width sign in the domain
- **WHEN** someone enters `ada@example，org`, `ada@example.org）` or `ada@example.org…` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

#### Scenario: Letters outside ASCII in the domain
- **WHEN** someone enters `ada@bücher.example` and presses "Send sign-in link"
- **THEN** the request goes out

#### Scenario: Hyphen at the edge of a part of the domain
- **WHEN** someone enters `ada@bücher-.example`, `ada@-bücher.example` or `ada@example.bücher-` and presses "Send sign-in link"
- **THEN** no request goes out and the field shows "This mail address is incomplete. Enter an address such as name@example.org."

#### Scenario: Hyphen inside a part of the domain
- **WHEN** someone enters `ada@bücher-laden.example` and presses "Send sign-in link"
- **THEN** the request goes out
