## Why

An organizer who opens "Add gathering" from the page of a project expects the new gathering to lie in that project. When the list of projects has not loaded yet or its load failed, "Save" stores the gathering outside the project and still opens the page of the project with the notice of `gathering-saved`. The organizer then believes the gathering lies in the project, and it does not.

## What Changes

- A new gathering opened from the page of a project is saved into that project or not at all, unless the organizer removed its tick or the project is gone. While the list of projects loads, "Save" and "Save & add another" wait for it and then send the project of origin ticked.
- When no usable list of projects came, because its load failed, paused offline or was cancelled, "Save" and "Save & add another" send nothing. The form names the failure in the alert region below its buttons, keeps every value and loads the list again, so that a later save can succeed.
- "Save" opens the page of the project only when the stored gathering lies in that project, judged by the answer of the server. Otherwise it opens the page of the gathering.
- The requirements name where "Cancel" leads: the page of the project the form was opened from, and the list of gatherings once that project is known to be deleted. The code already does this.
- Three flows stay as they are and may still store the gathering outside the project: the second save after the server refused the project of origin as deleted, a first list that no longer holds the project of origin and a tick the organizer removed on purpose.
- New tests cover a save before the list has loaded, a save after a failed load and "Cancel" after the project of origin was deleted. The test "names the project it was opened from when a later list no longer holds it" waits for the form to render again before it saves.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `projects`: "Create a gathering from a project" names the wait for the list, the failed load, the condition for returning to the project and both targets of "Cancel".
- `gatherings`: "Field of the projects" says that "Save" opens the page of the project only when the stored gathering lies in it.

## Impact

- `client/src/routes/_organizer/gatherings/-components/GatheringForm.tsx`: the save of a new gathering with a project of origin, the target after "Save".
- `client/src/routes/_organizer/gatherings/projects-field.integration.test.tsx`: new tests and the wait in one existing test.
- No change to the server, the API, the catalog or the database.
- The requirements this change modifies live in the unarchived changes `add-project-line-up` and `extend-project-line-up`, so this change is archived after both.
