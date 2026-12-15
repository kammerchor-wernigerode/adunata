## Why

An organizer who deletes a member or a section has ten seconds to withdraw the deletion, and nothing stops that countdown. A person who reads slowly, works on a phone or uses a screen reader may lose the deletion while still reading the notice. WCAG 2.2.1 counts such a countdown as a time limit that a person must be able to stop.

## What Changes

- During the withdraw period a second button stands next to the button that withdraws. It reads "Pause the time", in German "Zeit anhalten", while the time runs and "Let the time run", in German "Zeit weiterlaufen lassen", while it stands.
- Stopping holds the number and the draining bar together. Running on continues both from the rest. Nothing is deleted while the time stands, and leaving the page then sends no deletion.
- A visually hidden status region speaks one sentence on each press of the second button.
- The rule lives in the shared hook of the withdraw period and in one shared component for the pair of buttons, which "Delete member" and "Delete section" both use.
- The catalogs gain the two labels and the two announcements in English and German. The notices `member-delete-pending` and `section-delete-pending` stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `user-interface`: "Withdraw instead of confirm" gains the button that stops the time.
- `member-roster`: "Withdraw period of a deletion" refers to it.
- `ensemble-sections`: "Delete a section" refers to it.

## Impact

- Client only. No request, no server code and no schema change.
- `client/src/hooks/useWithdrawPeriod.ts`, a new shared component in `client/src/components/`, `DeleteMember.tsx`, `DeleteSection.tsx` and their integration tests.
- `server/locales/en.ftl` and `server/locales/de.ftl`.
- Out of scope: "Delete project", "Remove from the line-up", "Stop asking" and "Take off this gathering", a button that confirms a deletion at once, and a longer or configurable period.
