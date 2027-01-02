# Proposal

## Why

The sign of the start says "Adunata is loading …", in German "Adunata lädt …", on every instance, also where the operator set the name of the ensemble. Everywhere else the client shows "Adunata" only when no name is set or when the request for the name fails. At the start it cannot know the name yet, so its words name nothing. The specs allow the name there by mistake.

## What Changes

- The lines of the start read "Loading …", in German "Lädt …". People who ask for reduced motion see them, and a screen reader reads them on every slow start.
- The rule about the name of the product in texts loses its exception for the words of the start.
- The title of the entry page stays "Adunata" until the client sets one. A document needs a title, and no name of an ensemble is known at that point.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Words of the start" holds the new lines and does not name the product.
- `localization`: "Name of the product in texts" no longer allows the name in the words of the start.

## Impact

- `client/index.html` holds both lines.
- The test of the interface for the start reads both lines and measures their width.
- The architecture documentation stays as it is. It describes that the client holds these lines itself and does not quote them.
- Server, API, catalogs and dependencies do not change.
