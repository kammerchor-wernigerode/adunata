# Design

## Context

See `proposal.md` for the motivation. The findings of #397 come from older commits. This is what the current code shows.

- The server names a field and one of 29 codes of `ErrorCode` with status 422. Orval generates the codes as the constant `ErrorCode`, so a client built from the current OpenAPI document knows every code.
- `useSubmission` keeps only whether a request failed. The controls without a field throw the answer away with `return false`. `QuestionDialog` already takes a translated reason, which `DeleteMember` and the question of the settings use. The settings return it together with the periods to confirm.
- Six mappers turn a code into a text: `fieldMessage.ts`, `memberErrorMessage.ts`, `settingErrorMessage.ts` and local functions in `ProjectForm.tsx`, `SectionForm.tsx` and `ResponseForm.tsx`. Each ends in a default with the general sentence.
- `schemaResolver` stores a translated text as the message of React Hook Form, and so does every `setError` for a refusal of the server. `refusalsOf` returns codes.
- `ResponseForm` translates its field errors while it renders, so that part of #647 is solved. Only its note on a moved departure still keeps a translated text.
- `error-required`, `error-too-long`, `error-too-large`, `error-taken`, `error-number` and `error-date` have no reference in client or server. No code builds a key that starts with `error-` at run time.
- The language of a member has no place for an error in `MemberForm`.
- The server names the start and the end of a gathering as `start` and `end`. `problemOf` in `gatheringProblems.ts` turns them into the fields of the form for day, time and time zone. The form has two codes of its own beside those of the server, `incomplete` and `notAfterStartInZones`.
- `offsetMismatch` has no text in the client. The form sends no offset, so the server cannot refuse one of its saves with it today.

These points of the issue were not verified there and are now.

|Question|Answer from the code|
|-|-|
|Can `changed` occur for a project?|No. Only the event before a deletion could cause it, and the receiver in Participation never refuses that event.|
|Can `changed` occur when a gathering is created or deleted?|No. The receiver refuses only a join without a valid confirmation at a gathering where members stand. Nobody stands at a new gathering, and a deletion joins nothing.|
|Is the list of controls without a field complete?|It misses the sign-out, the request for a sign-in link and the download of the overview. All three have only failures without a reason, apart from the statuses 401 and 404 of the download.|
|Which of these controls can the server refuse with a reason?|The table below lists them.|

|Control|Reasons with status 422|Meaning of status 404|
|-|-|-|
|`NotifyMembers`|`cancelled`, `ended`|Gathering deleted|
|`RemindPending`|`cancelled`, `ended`, `begun`, `deadlinePassed`|Gathering deleted|
|`MailNotice`, "Resend" of an invitation|`cancelled`, `ended`, for a cancellation `notCancelled`, `ended`|Member taken out|
|"Revoke link" of an invitation|None|Member taken out|
|`TakeOffGathering`, `TakenOutList`, line-up of a gathering|`cancelled`, `ended`|Gathering deleted. The page of the line-up opens the list instead, as today.|
|Invite to a gathering|`cancelled`, `ended`, `inProject`|Gathering deleted|
|Invite to a project, "Invite again"|`noOpenGathering`|Project deleted|
|`RemindLineUp`, "Resend" and "Revoke link" of a project, `AskedLineUp`, `RemoveFromLineUp`, line-up of a project|None|Project deleted, or the member left it|
|`JoinCheckStep`|`changed`, and the reasons of the form of a gathering|Gathering deleted|
|`NewLinksQuestion`|The reasons of the form of a member|Member deleted|
|`CancelGathering`|`cancelled`, `ended`, which it treats as done, as today|Opens the list, as today|
|`DeleteMember`|`lastOrganizer`|Counts as deleted, as today|
|`DeleteGathering`, `DeleteProject`, `DeleteSection`|None|Counts as deleted, as today|
|Buttons that move a section|None|Section deleted|
|`ProjectCard` and the page of an invitation|The reasons of the response form|Link revoked or replaced, member taken off this gathering, gathering or project deleted|
|`CalendarDownload`|None|Link revoked or replaced. The text asks to reload, as today.|
|`ConfirmSignIn`|None|None. Status 401 opens the page of an invalid link, as today.|

## Goals / Non-Goals

**Goals:**

- One function turns an answer of the server into a message, for every control.
- The compiler refuses a code without a text.
- No component keeps translated text in its state.

**Non-Goals:**

- A reload of the page after a refusal. The message names what happened, and the controls that read their data again today keep doing so.
- New codes in the server.
- A message of the server at an unchanged field that stays when the client refuses another field at the next save. React Hook Form replaces all errors at each submit (`_formState.errors = errors` in `handleSubmit`). This design keeps the errors in React Hook Form, so it does not solve that case.

## Decisions

### A message is an id with its arguments

`l10n/translate.ts` gains the type `Message`, an id of the catalog with optional arguments. State holds a `Message` and the component translates it while it renders. A date or the city of a time zone in a message depends on the language too, so the state then holds the day or the name of the zone and not the formatted text, as for the note on a moved departure.

This holds for refusals and for every notice that a component keeps as text today: `ResponseForm`, the list of sections, `TakenOutList`, the page of an invitation, `Overview` with its two dialogs, the page of a project with `RemindLineUp`, the page of one member of a project, the status line of `ChoiceStep`, the status of a time zone that follows in `TimeZoneChoice`, `PlacesField`, the question of the settings and `JoinCheckStep`. #647 names only some of them, but they share the fault. The text of an open question keeps its state, because the dialog covers the switch of the language.

Alternative: store the answer of the server and map it while rendering. Every place would then need its table of texts at render time, and a client-side reason such as "nobody was reminded" has no answer to store.

### One function turns an answer into a message

A new file `client/src/lib/refusal.ts` holds three things.

- `codeTexts`, a `Record<ErrorCode, string>` with the id of a text for every code. A new code in the document breaks `pnpm run build` until it has an entry.
- `messageOfRefusal`, which takes a field, a code and a conflict, and an optional table of the caller with keys such as `mail.taken`. The entry of the caller wins over `codeTexts`. A form with codes of its own, such as `incomplete` of the form of a gathering, passes a table that its own type obliges to hold them.
- `messageOfAnswer`, which takes an answer with status and data, and the same table. That table may also hold `gone` for status 404 and `notAccepted`, with which a form warns about its entries.

|Answer|Message|
|-|-|
|List of errors with a known code|The message of the first error|
|404|`gone` of the caller, else `error-gone`. Every caller whose operation can answer 404 passes `gone`.|
|401|`error-signed-out`|
|403|`error-wrong-address`, because only the check of the origin answers with it|
|500 with a text as body, which is the identifier|`error-failed` with the identifier|
|No answer, an answer that throws while it is read, or any other status from 500|`error-unexpected`|
|Everything else, such as an empty list or an unknown code|`notAccepted` of the caller, else `error-not-accepted`|

The six mappers shrink to tables of data next to their form. `projects` and `sections` need their own text for `name.taken`, and the response form needs its texts for `gathering.begun` and similar codes. The caller passes further arguments, such as the count of characters.

The invite pages replace `error-unexpected` by `invite-send-failed`, as today. An error with an identifier shows `error-failed` there too.

Alternative: ids built from the code, such as `refusal-tooLong`. The compiler could not check them.

Alternative: texts from the server. The catalog and the language of the client would then exist twice, and the arc42 section on validation rules it out.

### An action returns true or a message

The action that a control hands to `useSubmission` returns `true` or a `Message` instead of a boolean. The hook returns `failure`, a `Message` or nothing, in place of `failed`. A thrown error becomes `error-unexpected`. A call site changes `return false` to `return messageOfAnswer(result, texts)`. The download of the overview keeps its state outside of the page in `useOverviewDownload` and not in `useSubmission`. It stores the message in place of `failed`. An answer with status 200 that names no file counts as `error-unexpected`, because it comes from a proxy, and so does the end at the time limit. The download fetches without the generated client, so it reads the identifier of a status 500 itself. After a 401 it checks the session again, as `useSubmission` does. `QuestionDialog` takes the same type, so its own type for a refusal goes away. The settings keep the periods in their own state and return only the message.

`QuestionDialog` puts the focus on "Back" unless the message is `error-unexpected` or `error-failed`. A second confirmation cannot succeed after any other answer. That keeps the behaviour of `DeleteMember` and of "Failure in the question".

### React Hook Form keeps the code

`schemaResolver` loses its parameter `describe` and returns the code as `message`. A refusal of the server sets `type: 'server'`, the code as `message` and its conflict in `types`, which React Hook Form declares for further results of a field and which `setError` stores unchanged. The type `server` stays, because `MemberForm` tells by it that a message comes from the server. Each form turns the error into a text while it renders. The form of a gathering keeps `problemOf`, its codes for the times and the order in which it checks refused fields again. Only the text moves from `setError` and the resolver into the render.

Two texts need more than the code.

- The count of characters of a project description comes from the current value. React Hook Form renders again only when the error of the field changes (`shouldRenderByError` compares old and new error). With a constant code the error stays equal, so the form must watch the description with `useWatch`. Otherwise the count stands still.
- The refusal of the projects of a gathering may name several projects and the state of the gathering at once. `types` holds the names of the deleted projects and whether the gathering is cancelled. The form looks the names up when the refusal arrives, because the list of projects loads again afterwards and no longer holds them.

Alternative: keep the refusals of the server in a state of their own beside React Hook Form. It would solve the known edge case, but every form would then compare values to find out when a message goes away, which React Hook Form does already.

### Sentences for a failure without a reason

The server answers a technical error with status 500 and an identifier that also stands in the log. The arc42 section on error handling says that the person can name it to the operator, but no code of the client reads it. `error-failed` now shows it. "Adunata did not answer" would be false for this answer.

Alternative: one neutral sentence for status 500 and for no answer. The operator would then have to find the entry in the log by its time.

A failed load of a list or a page keeps the sentence of today for every status, because its button "Try again" is the step that helps.

When the server took the save from the step "Check the change" and the client fails afterwards, `error-after-save` says that the change is saved. A second save is then not needed.

`error-unexpected` keeps its key and gets the text that the page for a failed load has today. `error-page-text` holds the same text and goes away. `error-not-accepted` is new. A second try helps when nobody answered. It does not help when the server refuses the form of a request, which happens to a page that is older than the server. A reload helps then, but it drops the entries of a form, so a form says that first. Status 403 comes only from the check of the origin, which refuses each request while the address of the page differs from the setting of the operator. A reload never helps there.

### The API answers an unreadable request with JSON

The extractors of the web framework answer with plain text and status 400, 413, 415 or 422. The generated client parses every body as JSON and throws, so it loses the status. A layer around the API replaces the body of each answer with a status from 400 to 499 and the content type `text/plain` by `ValidationErrors` with an empty list. It keeps the status. The OpenAPI document promises this body for status 422 already, so the two notes on a plain text answer go away. After that, an answer that the client cannot parse comes from a proxy, and "Adunata did not answer" is right for it.

Alternative: a fetch function of our own for Orval that tolerates text. It changes the generated code of every operation.

Alternative: an extractor of our own for each handler. A new handler could forget it.

### New texts

|Key|English|German|
|-|-|-|
|`error-unexpected`|Adunata did not answer. Try again in a moment.|Adunata hat nicht geantwortet. Versuch es in einem Moment noch einmal.|
|`error-not-accepted`|Adunata did not accept this. Reload the page and try again.|Adunata hat das nicht angenommen. Lade die Seite neu und versuch es noch einmal.|
|`error-not-accepted-in-form`|Adunata did not accept this. Note your entries and reload the page, because it then loses them.|Adunata hat das nicht angenommen. Notiere deine Eingaben und lade die Seite neu, denn dabei gehen sie verloren.|
|`error-failed`|Adunata could not do this. If it happens again, tell the operator the error { $id }.|Adunata konnte das nicht ausführen. Passiert es wieder, nenne dem Betreiber den Fehler { $id }.|
|`error-after-save`|Your change is saved, but the next page did not open. Reload the page.|Deine Änderung ist gespeichert, aber die nächste Seite ging nicht auf. Lade die Seite neu.|
|`error-wrong-address`|Adunata accepts nothing from the address of this page. Tell the operator.|Adunata nimmt von der Adresse dieser Seite nichts an. Sag dem Betreiber Bescheid.|
|`error-signed-out`|You are signed out. Sign in again.|Du bist abgemeldet. Melde dich neu an.|
|`error-gone`|This no longer exists. Reload the page.|Das gibt es nicht mehr. Lade die Seite neu.|
|`error-changed`|This changed in the meantime. Reload the page.|Das hat sich inzwischen geändert. Lade die Seite neu.|
|`error-gathering-gone`|This gathering no longer exists.|Dieses Treffen gibt es nicht mehr.|
|`error-project-gone`|This project no longer exists.|Dieses Projekt gibt es nicht mehr.|
|`error-project-member-gone`|{ $name } no longer belongs to this project.|{ $name } gehört nicht mehr zu diesem Projekt.|
|`error-member-gone`|This member no longer exists.|Dieses Mitglied gibt es nicht mehr.|
|`error-section-deleted`|This section no longer exists.|Dieses Register gibt es nicht mehr.|
|`error-invitation-gone`|This member no longer stands at this gathering.|Dieses Mitglied steht nicht mehr an diesem Treffen.|
|`error-gathering-cancelled`|This gathering was cancelled in the meantime.|Dieses Treffen wurde inzwischen abgesagt.|
|`error-gathering-not-cancelled`|This gathering is not cancelled, so no cancellation goes out.|Dieses Treffen ist nicht abgesagt, also geht keine Absage hinaus.|
|`error-gathering-begun`|This gathering has begun in the meantime.|Dieses Treffen hat inzwischen begonnen.|
|`error-deadline-passed`|The deadline for responses has passed in the meantime.|Die Frist für Antworten ist inzwischen abgelaufen.|
|`error-gathering-in-project`|This gathering belongs to a project now. Invite members through the project.|Dieses Treffen gehört jetzt zu einem Projekt. Lade Mitglieder über das Projekt ein.|
|`error-no-open-gathering`|No gathering of this project takes responses at the moment.|Zurzeit nimmt kein Treffen dieses Projekts Antworten an.|
|`error-time-offset`|This time does not fit its time zone. Check the time and the time zone.|Diese Uhrzeit passt nicht zu ihrer Zeitzone. Prüfe Uhrzeit und Zeitzone.|
|`error-language-unavailable`|This language is not available. Choose another one.|Diese Sprache gibt es hier nicht. Wähle eine andere.|
|`response-error-link-closed`|You can no longer answer for this gathering through this link. Look for a newer mail. If you find none, ask the people who plan the gathering.|Über diesen Link kannst du für dieses Treffen nicht mehr antworten. Such nach einer neueren Mail. Findest du keine, frag die Leute, die das Treffen planen.|
|`asked-add-inactive`|Only active members can join the line-up.|Nur aktive Mitglieder können mitwirken.|
|`asked-invite-nobody`|No invitation went out, because { $name } is inactive, in the line-up already or taken off every gathering.|Es ging keine Einladung hinaus, weil { $name } inaktiv ist, schon mitwirkt oder von jedem Treffen genommen ist.|
|`project-link-reminded-nobody`|No reminder went out, because { $name } is inactive, no longer in the line-up or has no open gathering left to answer.|Es ging keine Erinnerung hinaus, weil { $name } inaktiv ist, nicht mehr mitwirkt oder kein offenes Treffen mehr zu beantworten hat.|

`response-error-link-closed` stays true for every cause of a 404, because the answer does not tell them apart. `asked-invite-nobody` and `project-link-reminded-nobody` name every cause, because the server answers only with a count of 0. The texts follow the direction of #405: one sentence, and a further one only when it names a step. `error-too-large` and `error-taken` become the default texts of their codes. `error-required`, `error-too-long`, `error-number` and `error-date` go away, because nothing uses them.

### Architecture documentation and decision records

|Decision|Home|Record|
|-|-|-|
|One mapping from a reason to a text, and a control keeps the reason|[Validation and error handling](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling)|No. The section holds the subject and says already that the client turns a code into a message.|
|A component keeps the id of a message and translates while it renders|[Localization](../../../../docs/arc42/08-cross-cutting-concepts.md#localization)|No. The section holds how the client shows texts.|
|JSON for a request that the API cannot read|[Validation and error handling](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling)|No. The section holds the answers to errors.|

The first section gains what the client shows for a reason, for something deleted, for the identifier of a technical error and for a request without a usable answer, and that the binary turns a refusal of the web framework into an empty list of errors. The second gains the rule on the state of a component. The [white box of the client](../../../../docs/arc42/05-building-block-view.md#white-box-client) stays, because `lib` and `l10n` keep their responsibility.

## Risks / Trade-offs

- [A code gets a default text that does not fit a new place] → `codeTexts` names gatherings and projects only where the server uses the code for them alone. A form with another meaning passes its own entry.
- [`types` of React Hook Form changes its meaning in a new version] → The integration tests of a taken name and of a deleted project fail then.
- [The layer hides the text of the web framework from a person who calls the API by hand] → The status stays, and the OpenAPI document describes the expected form.
- [A handler answers with plain text and a status from 400 to 499 on purpose one day] → No handler does so today. The layer would replace the body, which a test of that handler shows at once.
- [Many tests quote the old sentence] → They change together with the catalog in the first task that touches it.
- [The delta changes many requirements that quote the sentence or name its key] → Each now points to "Text of a failed action" of `user-interface`, so no requirement contradicts another. Apart from the texts, only the requirements that the proposal names change their behaviour.
- [In the forms, an error of the client after a stored save counts as no answer, apart from the step "Check the change"] → As today. The forms wrap the request and what follows in one call, and to split them in every form has no known case that needs it.
- [Members read a number they cannot use] → The sentence says to whom to give it, and the number holds no detail and no personal data.

## Migration Plan

Three pull requests follow each other, so that each stays small enough for a second reader. The first holds this plan, the second the mapping and the controls without a field, the third the answer of the API, the forms and the switch of the language. The answer of the API comes together with the forms, because some forms show nothing for an empty list of errors until they use the mapping. For the same reason `error-unexpected` keeps its text until the third, because the forms use it for reasons too. Until then the mapping uses `error-page-text`, which holds the new text already. One constant `noAnswer` in `lib/refusal.ts` names the key. The mapping, the hook for a thrown error, the download and the rule for the focus of a question all read that constant, so the third pull request changes the key in one place. No data migrates. A page that was open before the update keeps its statuses and codes. Only for a request that the server cannot read, such a page gets an empty list of errors, and some of its forms then show nothing until a reload. A rollback reverts the pull requests in the opposite order.
