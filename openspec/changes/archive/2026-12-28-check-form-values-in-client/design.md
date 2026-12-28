# Design

## Context

See `proposal.md` for the motivation. These facts of the current code shape the approach.

- The server builds the OpenAPI document with utoipa. A request type in an inbound adapter, such as `ProjectChange`, is a plain struct of strings. The limits are constants in the domain crates and only the body of a response carries limits in its schema.
- Orval generates `client/src/api/generated/api.zod.ts` from `client/openapi.json`. Only `client/src/api/contract.test.ts` imports it.
- `client/package.json` lists `zod` and `@hookform/resolvers`. No code of a form imports them.
- A form already reports a check of its own in the shape of a field error of the server, a field and a code. `gatheringProblems.ts` and `problemsOf` in `MemberForm.tsx` return such a list and the mapper of the form turns each code into a text.
- Five forms hold their values with React Hook Form and set a refusal with `setError`. The response form and the request for a sign-in link use `useState`. Every form sets `noValidate`.
- The values of the forms of a gathering, a member, a project and a section have the shape of their request body, apart from the role of a member. The settings differ. Their body is a list of pairs of a key and a value and the limit of a value depends on its key, which one schema for the value cannot express. The form checks each value with `problemOf` in `settingValues.ts`.
- The body of the request for a sign-in link holds one text without a limit, and the page has a check of its own.
- The server trims a text and then counts its characters with `chars().count()`, which counts Unicode code points. A zod string of the installed version counts code points too and JSON Schema defines `maxLength` the same way. The attribute `maxlength` of a browser counts UTF-16 code units.
- The annotations of utoipa for a length, a range and a pattern take a literal and no constant. The annotation `schema_with` takes a function, which can read constants.
- The structure rule of the client puts `lib` above `api`, so code in `api` cannot import from `lib`. The white box of the client describes `api/generated` as generated code.

## Goals / Non-Goals

**Goals:**

- Each limit that the OpenAPI document can express exists once in the client, in the generated schema.
- The forms check with the generated schema through the resolver for zod, so a new form gets the check with one call.
- Client and server agree on every value at a limit.

**Non-Goals:**

- New texts for messages or a shared mapper from a code to a text. Issue #397 owns both.
- A second grammar for mail addresses in the client.
- A check when a person leaves a field.
- A mark at required fields or a list of errors above a form.
- A typed field per setting in the API.

## Decisions

### The request types carry the limits in their schema

The text fields of the request types of a gathering, a member, a project, a section and a response name their schema with `schema_with`. Three functions of the crate `web`, which every inbound adapter already uses, build it: a required line, optional lines and a list of required lines. Their limits are const parameters and each field passes the public constant of its domain. So the document cannot drift from the domain and no literal repeats a limit. The number of beds and the free seats keep their literals, and a test of the binary compares them with the constants.

Control characters go into the document as a pattern. A field of one line gets `^[^\x00-\x1F\x7F-\x9F]*$`. A field of several lines gets `^[^\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]*$`, which lets tab, line feed and carriage return pass. Both use only syntax that Rust and ECMAScript read the same way, with and without the flag `u`. The ranges are the Unicode category Cc, which `char::is_control` tests. The two patterns stand once in the crate `web`.

A schema built this way also names the limits of the items of a list, such as the length of one place.

Alternative: literals in the annotations with a test against the constants. Each limit would then stand twice, and each pattern once per field.

Alternative: generate the schema from the value objects of the domain. The domain would then depend on utoipa, which the rings do not allow.

Alternative: write the limits a second time in the client. That is the state that #482 reports.

### The forms check with the resolver for zod

The forms of a gathering, a member, a project and a section pass `zodResolver` of `@hookform/resolvers` with the generated schema of their operation to `useForm`. React Hook Form then blocks a refused submit and after it runs the resolver again on each change. An error that the server set stays a `setError` and goes away on the next change of its field.

One shared function in `client/src/lib/` wraps this for every form. It takes the generated schema and returns the resolver. It adds two things that every form needs.

- It trims every text before the check with `trimmed` of `client/src/lib/invisibleCharacter.ts`, in a preprocessing step of zod. `trimmed` drops the white space that the server drops, which `String.prototype.trim` does not. The resolver hands the trimmed values to the submit, so the form sends what the client checked.
- It gives each issue of zod a code of the server, through the error option of zod. The mapper of the form then turns the code into a text, as it does for a refusal of the server.

|Issue of zod|Code|
|-|-|
|An empty value of a required field of any type, such as an empty text or an empty day|`required`|
|A text longer than its maximum|`tooLong`|
|A list longer than its maximum|`tooMany`|
|A list shorter than its minimum|`required`|
|A number outside its range|The code that the form names for the field, because the server answers `tooLarge` for the number of beds and `invalid` for the free seats. Without a name it is `invalid`.|
|Every other issue, such as a pattern|`invalid`|

An issue inside a list, such as one place, counts for the field of the list.

The response form keeps `useState`. It parses the body it would send with the same schema and the same codes. After a refused submit it checks the questions that were on the page again when a value changes. A question that appears later waits for the next submit.

The settings and the request for a sign-in link keep their own checks and do not use the schema. The schema of the settings cannot hold a limit per key and the schema of the sign-in holds none. Both checks already refuse before a request.

zod tries `new Function` to speed up its checks, which the Content Security Policy reports as a violation. The entry point of the client turns this off with the option `jitless` of zod.

Alternative: a function of our own that checks the body in the submit handler. It would build again what the resolver and React Hook Form already do and the message would go away on the first keystroke, also for a value that is still refused.

Alternative: put the function into `client/src/api/`. The structure rule refuses the import of `trimmed` from there and the white box calls that block generated.

### A rule that the document cannot express extends the schema

A form adds such a rule to the generated schema with `refine` or `superRefine` and names the code of the server as its message. This change adds two and keeps the existing ones.

- The form of a member refuses a mail address without an at sign between two non-empty parts. Every parser refuses such an address, so the check cannot refuse an address that the server accepts. The grammar of an address stays with the server.
- The response form refuses a time whose minute is neither 00 nor 30. A pattern in the document would fix one spelling of a time.
- The checks that exist today stay, such as the days and the places of a gathering and the characters of a mail address.

The resolver keeps the first issue of a field, and zod reports the issues of the generated schema before those of a rule of the form. Where both refuse the same value, the table above gives the code of the generated issue. So an empty day stays `required`, as today.

After a change, React Hook Form updates only the error of the changed field. A rule over two fields puts its error at one of them, such as a deadline that ends in the past for the first day. The partner names such a field with `deps` when it registers, so a change of the partner checks the field again. A refusal of the server at the role of a member stays then, because the client cannot judge it.

### Client and server count characters

The server counts code points after trimming, and so do zod, JSON Schema and the constraints of the database. No count changes. A test of the generated schemas and a test of the text rules of each domain hold a character outside the Basic Multilingual Plane as one, so an update of zod that counts differently turns red.

The comment field keeps `maxLength`, which counts UTF-16 code units. It never takes more than the server accepts, but it takes only 1000 characters outside the Basic Multilingual Plane, as today.

### The domain of Participation refuses equal times

The comparison in `response.rs` changes from "before" to "at or before" and keeps the code `beforeArrival`. Stored rows load without a check, so a stored response with equal times still shows. The server refuses it when someone saves it again without a change of the times. No migration touches stored rows.

### Required and optional fields

A field that the form refuses when empty gets `aria-required="true"`. The forms use no native `required`, because some pairs of browser and screen reader announce an empty required field as invalid before a person entered anything, which the requirement "Moment of a field error" excludes. The fields that carry `required` today change to `aria-required`. A day and a time of the period may stay empty only together, so each carries `aria-required` while the other holds a value. The button that opens a calendar carries neither, because ARIA allows no `aria-required` on a button. The native control of a touch device carries it. On the button the missing mark "(optional)" tells that a day is required.

The label of a field that a form accepts empty ends in "(optional)", in German "(freiwillig)", as the comment of a response does today. A required field gets no mark. The test of BITV asks in its step 9.3.3.2 whether required fields carry a text or all other fields carry "(optional)". Most fields are required, so the mark at the optional ones adds the least text. A checkbox and a group of choices with a preselected value get no mark, because nobody can leave them empty.

Alternative: an asterisk at each required field with a legend. It marks most fields of every form.

### Architecture documentation and decision records

|Decision|Home|Record|
|-|-|-|
|Limits in the schema of the request types and the test against the domain|[Validation and error handling](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling)|No. The section holds the subject, and the choice follows ADR 0008.|
|The forms check with the resolver for zod and the generated schema, and the settings and the sign-in double their rules by hand|Same section|No. ADR 0008 already names React Hook Form and the generated zod schemas for the forms.|
|Length counts characters after trimming|Same section|No. The section holds the rules for text fields.|
|Patterns for control characters in the document|Same section, in the paragraph on control characters|No. Same reason.|
|Departure equal to arrival|The capability `responses`|No. It is a rule of the domain and no architecture.|
|Required state and the mark of optional fields|The capability `user-interface`|No. It is a rule of the interface and no architecture.|

The section [Validation and error handling](../../../../docs/arc42/08-cross-cutting-concepts.md#validation-and-error-handling) says today that the client checks the same input before the server. It gains where the client takes its rules from, which rules a form doubles by hand and how both sides count a length. The [white box of the client](../../../../docs/arc42/05-building-block-view.md#white-box-client) stays, because the shared function is a helper of `lib`, which the white box already describes.

## Risks / Trade-offs

- [The document names a limit for the trimmed text and a reader of the API who sends untrimmed text may see another result than the schema predicts] → The description of the field says that the server trims before it counts.
- [A pattern in the document and `char::is_control` drift apart] → A test of the binary gives each control character and each printable ASCII character to the value object of each field and compares the outcome with the pattern of the document.
- [A resolver changes when React Hook Form moves the focus] → The integration test of one form asserts the focus after a refusal of the client and after one of the server.
- [The message for a description that is too long holds a count and stands in an element with `role="alert"`, so a screen reader may read the new count after each change] → The count follows the value, because a stale count is wrong. The message ends with the first change that brings the text below the limit.
- [A member with a stored response of equal times cannot save another change] → The form shows the message at the departure, which names the fix.
- [The pages behind a personal link load zod and the resolver, about 45 kB more after compression] → The pages with a form need them for the check, and the browser caches them.

## Migration Plan

One pull request holds server and client, because the generated code follows the document. No data migrates. A rollback reverts the pull request.
