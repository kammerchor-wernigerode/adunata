# Spec Delta

## MODIFIED Requirements

### Requirement: Words of the start
While the operating system asks for reduced motion, the line "Loading …" and its German form "Lädt …" SHALL stand in the middle of the window in place of the spinner of the start, at the same times. Neither line SHALL name the product or the ensemble. Each line SHALL carry its language in `lang`. A region with `role="status"` SHALL exist from the start of the document, SHALL be empty for a screen reader until the sign appears and SHALL then hold both lines, also while the spinner shows. The spinner SHALL be hidden from a screen reader.

#### Scenario: Reduced motion
- **WHEN** the operating system asks for reduced motion and the texts have no answer after 1 second
- **THEN** both lines stand in the middle of the window, the first with `lang="de"` and the second with `lang="en"`, and no spinner shows

#### Scenario: Reduced motion in the first second
- **WHEN** the operating system asks for reduced motion and less than 1 second has passed
- **THEN** neither line shows

#### Scenario: Screen reader
- **WHEN** the spinner shows without reduced motion
- **THEN** the region with `role="status"` holds both lines in the accessibility tree, neither line is visible and the spinner is not in that tree

#### Scenario: Instance with the name of the ensemble
- **WHEN** the operator set the name `Vocal Ensemble Lindenhall` and the texts have no answer after 1 second
- **THEN** the region with `role="status"` holds only "Loading …" and its German form "Lädt …"
