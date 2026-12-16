## MODIFIED Requirements

### Requirement: Action bar follows its section
A bar at the bottom of a section, or right after the card it ends, SHALL run from edge to edge of the screen exactly when its section or that card does. The width below which a section runs from edge to edge SHALL be stated once per page width, and every block that follows that width SHALL take it from there.

#### Scenario: Bar on a phone and on a desktop
- **WHEN** someone opens a page with a bar at the bottom of its section, such as the line-up of a project on the listing width, or a page with a bar after the card it ends, such as the form of a section on the reading width, at 390 px and at 1280 px
- **THEN** the left and the right edge of the bar line up with those of its section, or of the card it ends, within 1 px and the page scrolls only vertically

#### Scenario: One breakpoint per page width
- **WHEN** someone reads `client/src/components/Section.tsx`, `client/src/components/ActionBar.tsx`, `YearBox.tsx`, `MoreGatherings.tsx` and `PastGatherings.tsx`
- **THEN** none of them names the container variant `@max-reading/page` or `@max-columns/page`, each takes its classes per page width from `client/src/hooks/usePageWidth.ts`, and a unit test fails when the classes of one page width in that file use two different breakpoints
