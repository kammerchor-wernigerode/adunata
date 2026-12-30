# Design

## Context

`GatheringList` in `client/src/participation/` renders every row of a gathering, for the gathering list (`ByDate`, `ProjectGroup`, `ByProject`, `PastYears`) and for the page of a project (`ProjectGatherings`, `MoreGatherings`). Its rows hold no action.

In `GatheringForm.tsx`, `cancel()` and `settle()` open the page of a stored gathering. Every way to store passes `settle()`, also the question about the change mail and the step "Check the change". The prop `project` belongs to a new gathering. It ticks that project and decides the way back.

The page of a project already shows the state `savedGathering` of a navigation as a notice. The gathering list shows only `deleted`.

## Goals / Non-Goals

**Goals:**
- One place decides the way back of a stored gathering for "Cancel" and for every way to save.

**Non-Goals:**
- No change to the form of a new gathering.
- No restored scroll position and no focus on the row after the return. The focus follows the rules that hold for every page.

## Decisions

### The address of the form carries the view that opened it
The route `/gatherings/$gatheringId/edit` takes the search parameter `from=list` for the gathering list or `project=<id>` for the page of a project. `validateSearch` drops every other value, as in `/gatherings/new`, and `project` wins if both are present. The concept for state in `docs/arc42/08-cross-cutting-concepts.md` puts state that a link should carry and that is not personal into the address. `/gatherings/new?project=` and the page "Set line-up" with `gathering=` do the same. The target survives a reload and a sign-in and does not depend on the history of the browser. The state of the navigation was the alternative, but a sign-in loses it. Going back in the history was rejected, because it leaves Adunata when the form was opened in a new tab.

The order of the gathering list needs no parameter, because the client remembers it on the device.

### The form decides the way back from the project or the list
The route passes the project or the gathering list of its address to `GatheringForm`. `cancel()` and `settle()` both ask one function for the target of a stored gathering, which is the page of the gathering when the address names no view. The form reuses the prop `project` of a new gathering, because it already forgets that project once the server refuses it as deleted or the first list of projects does not hold it. The gathering list then takes the place of the page of the project, so that a save does not end on the page for a missing record. The prop ticks nothing in the form of a stored gathering.

### Save always returns to the view, also without the tick of the project
A new gathering opens its own page when it does not lie in the project of origin. A changed one returns to the page of the project even then, because the author of the issue decided that "Save" returns to the view that opened the form.

### Notice with the first sentence alone
The return passes `savedGathering` without `invitationCount`, and the form reads no counts for it. The second sentence says that members are not notified yet, which is wrong for a gathering whose members were notified. The gathering list shows `savedGathering` with `useArrivalNotice`, `useGatheringSpan` and the text `gathering-saved`, as the page of a project does.

### Rows
- The action is a `Link` in a `Button` with `asChild`, the variant `ghost`, the size `icon`, muted as in `MoveButton.tsx`, and the icon `Pencil` of `lucide-react`. The existing text `gathering-edit-title` ("Edit { $title }", in German "{ $title } bearbeiten") is its `aria-label`.
- A row offers it when `gathering.cancelled` and `gathering.ended` are both false, the condition of the page of a gathering.
- `GatheringList` takes an optional id of the project whose page shows it and links with `project=<id>`, otherwise with `from=list`. Only `ProjectGatherings` and `MoreGatherings` pass it. A group of a project in the gathering list passes none, because its rows return to the gathering list.
- The grid of a row gets a last column for the action when at least one row of its list offers it. Every row of that list then keeps the column, so that the states of the responses line up. A list without an action, such as a past year, keeps its width.
- Below a page container of 18rem the action moves to a line of its own below the responses. The date block, the button, the gaps and the padding take 11.25rem, so the title keeps at least 6.75rem beside the action. At 320 px the container is 20rem wide. At 390 px with text at 150 % or more it is narrower than 18rem, and the title would break inside its words.

### Architecture documentation and records
No section of `docs/arc42/` changes. The concept for state in section 8 already covers the address and the notice, and the building blocks stay the same. No decision needs a record, because section 8 holds the subject of the first one and the others concern only the layout and flow of these pages, which the specs hold.

## Risks / Trade-offs

- [The project is deleted while the form is open] → Once the server refused the project, the gathering list opens. Without such a refusal the address of the project shows the page for a missing record, as for every visit, with a link to the gathering list. A save that removed the tick of that project loses its notice on this way.
- [A copied address of the form carries the view] → It leads back to the gathering list or the project, both of which every organizer may open.
