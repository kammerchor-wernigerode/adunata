# Design

## Context

`ChoiceStep.tsx` renders the button behind `ticked.length > 0` between the status line and the `ul` of rows, which causes the jump. Both invite pages use this component. It already derives `rows`, the rows that search and view leave, `tickable`, the ids with a check box, and `ticked`. In the view "Selected" the rows come from `shownSelected`, which a tick does not change, so a row that loses its tick stays.

The shared `Checkbox` wraps the checkbox of Radix. Radix knows `checked="indeterminate"`, reports it as `aria-checked="mixed"` and turns it into ticked on a press. The wrapper draws a check mark for that state too, without the filled background, so the mixed state has no look of its own yet.

## Goals / Non-Goals

**Goals:**
- One control that is always in the same place while rows show.

**Non-Goals:**
- The pages "Line-up at this gathering" and "Edit line-up" keep what they have. They get issues of their own, so no shared component for a list head is built here.
- What a preselection ticks does not change.

## Decisions

The issue and the answers of its author settle that a checkbox in the head replaces the button, that it acts on the shown rows only, that hidden ticks stay, that it includes asked members, that a press in the mixed state ticks all, and that only the two invite pages change. The rest is decided here. No decision needs a record. All of them concern the look and behaviour of one step, which the capability `invitations` holds.

- **The name is "Select all shown", in German "Alle angezeigten auswählen", as visible text.** "Select all" alone would promise hidden members too while a search is active, and this choice decides who gets a mail. The name stays the same in every state, because the state of the checkbox already says the rest.
- **The head is a row above the `ul`, not an item in it.** It is no member, and a screen reader counts the items of the list. It has the layout of a member row, with the check box in the same column, a label at least 2.75rem high and the separator lines of the list. Its text is small and in the soft text colour. A real table was rejected, because the rows have no columns.
- **No row, no head.** The empty texts already stand in place of the rows, and a tick never leads into or out of that state.
- **No shown row with a check box disables the checkbox.** Leaving the head out would let the list start at another height depending on the search.
- **The focus stays on the checkbox.** The button had to send the focus to the status line because it vanished. The checkbox stays, so that focus move and the `tabIndex` and `ref` of the status line go. The status region announces the count as after a single tick.
- **A press is one update of the choice.** Ticking the rows one by one would spend the limited history writes while the session storage refuses writes.
- **A press that clears also drops the ticks of members without a check box.** This is the one exception to the rule that hidden ticks stay, and it holds whether or not the row shows. Such a tick counts nowhere, but it stays stored and would come back with the check box, so a member would get a mail that nobody chose. A press that ticks leaves these ticks alone, because it promises nothing about members it does not show.
- **A text above or in a row takes the room of the longest text it can change to.** A tick drops the sentence about an applied preselection from the status line, changes the number in it and turns "asked" into the longer "invited again". Each could change the number of lines at 390 px and move the rows. So the status line keeps the room of the last applied sentences with the highest number until the search, the view, the entry of the history or the preselection changes, and the note keeps the room of "invited again". The room is an invisible copy of the text in a pseudo-element, which a screen reader does not read. A fixed height was rejected, because it depends on the language and the font size. The status line below the list was rejected, because the organizer would no longer see the count beside the search.
- **The mixed state is drawn in the shared `Checkbox`.** It gets the fill of the ticked state and a minus sign from `lucide-react`. No other page passes `indeterminate`, so no other page changes. A disabled checkbox in this state keeps the system colour for disabled text under forced colours, as `user-interface` asks of every disabled field.

### Architecture documentation

No section of `docs/arc42/` changes. The building blocks, the runtime and the concepts stay, and none of them describes the button.

## Risks / Trade-offs

- [A press on the page of a project ticks asked members, who then get a second mail] → Their rows say "invited again", and the step "Check" counts them before anything is sent.
- [After a preselection and a tick, an empty line can stay below the status line] → It goes with the next search, view or preselection, and an empty line disturbs less than a list that moves under the pointer.
- [Existing tests count or index every checkbox of the page] → The tasks name the files, and those tests address the rows of the list instead.
