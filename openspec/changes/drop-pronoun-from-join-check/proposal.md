# Proposal

## Why

The German opening sentence of the step "Check the change" calls the invited members of a gathering "seine" members. The pronoun does not fit a gathering with a feminine title such as "Generalprobe", where it seems to refer to the project instead.

## What Changes

- The German opening sentence for two or more invited members names them with an article instead of a pronoun, so it is right for every title.
- The German sentence for one invited member and both English sentences stay as they are.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: The requirement "Opening and closing sentence of the step" quotes the new German text and gains a scenario for a gathering with a feminine title.

## Impact

- `server/locales/de.ftl`, the plural form of `join-check-opening`
- `client/src/routes/_organizer/gatherings/join-check.integration.test.tsx`, which quotes the text
