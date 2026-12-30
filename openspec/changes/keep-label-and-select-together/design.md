# Design

## Context

See proposal.md for the motivation. `OverviewContent.tsx` puts two `Label` and two `SelectField` as four items into one `flex flex-wrap` container. The issue names `Overview.tsx`, but the controls live in `OverviewContent.tsx`. `OverviewSkeleton.tsx` repeats the same four items as bars, so it breaks in the same way.

A select is a native control on a coarse pointer, as wide as its widest option, and a component of the client otherwise, as wide as its chosen value. The arrangement has to hold for both. `PageBody.tsx` provides the container `page`, and `@max-reading/page` is the existing variant for a page narrower than 34rem.

## Goals / Non-Goals

**Goals:**

- The room that label and select need decides whether a pair breaks, in every language and text size.

**Non-Goals:**

- A shared component for a label beside a select. Only the overview has this arrangement.
- A change to `SelectField`, `Label` or the filters above.

## Decisions

### Decisions of the issue

- A label and its select never stand on different lines while both fit on one line.
- On a narrow screen the pairs stand below each other, "Sort by" first, with the label left and the select right of it.
- Both selects start at the same left edge. The first decision goes before this one, so it holds where each line has room for the wider label.
- On a wide screen both pairs stay on one line, as today.

### Two wrapping pairs in one container

Each label and its select get a wrapping flex container of their own. The outer container is a column below `reading` and a wrapping row from there on. The gap is 1rem between items on a line and between the pairs, as `user-interface` asks for stacked fields, and 0.5rem between a label and a select below it. Both pairs with the longest German texts need about 30rem, and a page of 34rem has 32rem inside its padding. If enlarged or longer texts ever need more, the row breaks between the pairs.

The markup stays the same in both forms, so a container query decides and not `useWidthInRem`, as "User interface" in section 8 of the architecture documentation asks.

### Same left edge through equally wide labels

Below `reading` each label grows up to the width of the wider of the two labels. It carries the text of the other label in a data attribute and renders it with `::after` as a block without height and with `visibility: hidden`. The label is a flex row by default, so it becomes a column in this form for the hidden text to lie below and not beside the visible one. The hidden text does not enter the accessible name of the select. On a wide page the hidden text is off, so the distance between label and select stays as today.

The width of the hidden text takes no part in the decision about the line break, because a flex container breaks its lines by the width of its items before they grow. The label starts at `min-content`. Its own text lies in an element with the width `max-content`, while the hidden text may break after every character, so `min-content` is the width of its own text on one line. The label then grows into the free room up to `max-content`, the width of the wider text. A line without room for the wider label still keeps its select beside its label, which then starts further left. The element of the own text is at most as wide as the label, and the label shrinks to the width of its pair, so a text wider than the pair wraps instead of reaching beyond the page.

The skeleton uses the same classes and the translated texts of the labels, so its bars stand where the selects appear. The bar of a select takes its width from the invisible text of the choice of the first visit, with the padding of the select. On a coarse pointer it takes the widest option, as a native select does. A fixed width would break the pair at another width than the select once the text is enlarged. The skeleton knows from the last overview in this browser whether the ensemble has sections. On the first overview in a browser it takes "Status" for the choice of "Group by", while the overview opens with "Section". With enlarged text the bar and the select can then stand on different lines, because the skeleton cannot know the sections before the data arrive.

Alternatives:

- A grid with one column for the labels and one for the selects aligns the selects too. It cannot move a select below its label by the room it needs, only at a fixed width. The labels differ in length between languages, so one width would break an English pair that still fits.
- A fixed minimum width of the labels has the same weakness and goes wrong with the next change of a text.

### Pair without enough room

The issue leaves open how a pair breaks at 320 px and with text at 200 %. The select moves directly below its own label, at the left edge of the pair. At 320 px with text at 100 % both languages still fit on one line.

At 320 px with text at 200 % the button "Edit gathering", in German "Treffen bearbeiten", is wider than the page and makes it scroll sideways. That button is no part of this change, so the requirement there holds for the two pairs and not for the whole page.

Each pair breaks on its own, because the first decision of the issue holds for each label and its select. The two selects differ a little in width, so in a narrow range of widths one pair may stand on one line while the other breaks. Each select is still next to its own label there.

### Architecture documentation

No section of `docs/arc42/` changes. The rules in "User interface" of section 8 already say that layout follows its container and that a container query serves a layout whose markup stays the same. No decision needs a record, because the arrangement of two controls follows these rules and changes no existing record.

## Risks / Trade-offs

- [The hidden text could reach a screen reader] → `visibility: hidden` keeps it out of the accessibility tree, and the existing tests find both selects by their exact names. An end-to-end test runs them in a real browser.
