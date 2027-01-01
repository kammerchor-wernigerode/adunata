# Proposal

## Why

When Adunata starts, the window stays blank until the script, the texts and, in the organizer area, the session have loaded. On a slow connection nobody can tell whether anything happens. The name of the ensemble arrives after the frame, and where its line stands on its own, what stands below it moves.

## What Changes

- From 1 second after the start a spinner stands in the middle of the window. It shows before the script has run and stays until the first page, its skeleton or a notice appears, for at least 500 milliseconds.
- Under reduced motion the lines "Adunata lädt …" and "Adunata is loading …" stand there instead. A screen reader gets both lines in either case.
- The name of the ensemble has its line from the start, in the sidebar and in the header. The line stays empty until the name is known.
- The specification names the texts that show before a catalog has loaded as an exception to the catalogs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: new requirements for the sign of the start and for the line of the name. `No frame before the session is known` names the spinner, and `Shortest time of a skeleton` says how the time counts behind it.
- `localization`: `Text from catalogs`, `Texts that do not load at the start` and `Name of the product in texts` allow the two lines of the start.

## Impact

- Client: `client/index.html`, `client/src/index.css`, `client/src/main.tsx`, `client/src/lib/`, `client/src/components/PageTitle.tsx`, `client/src/components/PageSkeleton.tsx`, `client/src/app/EnsembleName.tsx`, `client/src/routes/_public/route.tsx` and `client/src/l10n/CatalogUnavailable.tsx`.
- Tests: a new end-to-end test of the start.
- Documentation: `docs/arc42/04-solution-strategy.md` and `docs/arc42/08-cross-cutting-concepts.md`.
- No change to the API, the server, the `Content-Security-Policy` or the dependencies.
