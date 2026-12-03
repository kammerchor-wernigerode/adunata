## MODIFIED Requirements

### Requirement: Type
Headings, the place of a gathering and the numbers of the day strip and of a tally SHALL use the serif typeface. Every other text SHALL use the sans-serif typeface. Body text SHALL have the weight 400, buttons, links and names 500, and labels, headings of fields and the main action 600. Headings SHALL have the weight 650. No text SHALL be heavier than 650, except in a mail: there the heading and the numbers of the day strip SHALL use Georgia, the serif font of the device, at the weight 700, because it has no weight between 400 and 700. The place of a gathering SHALL be italic.

#### Scenario: Bold markup
- **WHEN** a text marks a word as strong
- **THEN** the word has the weight 600

#### Scenario: Place of a gathering
- **WHEN** a member opens the response page
- **THEN** the place of the gathering is set in the italic serif typeface

#### Scenario: Heading of a mail
- **WHEN** someone reads the HTML part of an invitation mail
- **THEN** its heading and the numbers of its day strip are set in Georgia at the weight 700, and no other text of the mail is heavier than 600

### Requirement: Day strip
The day strip SHALL show the days of a gathering as one cell per day with the weekday and the day of the month. When the gathering lasts more than 7 days, or lasts several days and a cell would be narrower than 2.5rem, the strip SHALL instead show three cells of equal width: the first day, the number of days and the last day. A screen reader SHALL read the strip as one image named with the full date or date range. In a mail, which cannot measure its width, the strip SHALL switch to three cells by the number of days alone, every cell SHALL have the same width, the numbers SHALL not wrap, and the full date SHALL stand as text below the strip, which a screen reader then skips.

#### Scenario: One day
- **WHEN** a gathering lasts one day
- **THEN** the strip shows one cell

#### Scenario: Seven days
- **WHEN** a gathering lasts 7 days, the strip is 358 px wide and the text has its default size of 16 px
- **THEN** the strip shows seven cells

#### Scenario: Eight days and more
- **WHEN** a gathering lasts 8, 14 or 30 days
- **THEN** the strip shows the first day, the number of days and the last day

#### Scenario: Seven days with enlarged text
- **WHEN** a gathering lasts 7 days and the strip is 288 px wide with the text enlarged to 200 %
- **THEN** the strip shows the first day, the number of days and the last day, and no cell leaves the strip

#### Scenario: Seven days in a mail at 320 px
- **WHEN** a mail client 320 px wide shows the invitation mail of a gathering of 7 days
- **THEN** the strip shows seven cells of the same width, each number stays on one line and the mail does not scroll sideways

#### Scenario: Fourteen days in a mail
- **WHEN** Adunata invites a member whose language is German to a gathering from Monday 5 to Sunday 18 July 2027
- **THEN** the strip of the HTML part shows three cells of the same width with "Mo 5.", "14 Tage" and "So 18.", and the line below reads "Montag, 5. bis Sonntag, 18. Juli 2027"

#### Scenario: Full date in a mail
- **WHEN** Adunata queues a mail about a gathering of one day, of several days within a month, across two months or across two years
- **THEN** the line below the strip reads, in German, "Freitag, 12. März 2027", "Freitag, 12. bis Sonntag, 14. März 2027", "Freitag, 30. April bis Sonntag, 2. Mai 2027" or "Donnerstag, 30. Dezember 2027 bis Sonntag, 2. Januar 2028", and in English "Friday, March 12, 2027", "Friday, March 12 to Sunday, March 14, 2027", "Friday, April 30 to Sunday, May 2, 2027" or "Thursday, December 30, 2027 to Sunday, January 2, 2028"

#### Scenario: Screen reader in a mail
- **WHEN** a screen reader reads the HTML part of a mail about a gathering
- **THEN** it announces no table for the strip and reads the full date once
