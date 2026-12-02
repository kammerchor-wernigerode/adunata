# Design

## Context

The response page lives in `client/src/routes/invitation/index.tsx`. It puts the title through `PageTitle` on the page colour, then place, description and day strip in a loose block, then one section per state. `ResponseForm` in `client/src/components/` serves the page of the member and the page of an organizer for one invitation. It opens with "accepted" chosen and every question visible, asks for arrival and departure with the `DatePicker` and a time input, and reports a save in a grey paragraph and an error in a bare paragraph with `role="alert"`. `Attendees` shows names as tags with a "more" button. `CalendarDownload` is a section of its own.

The server sends the page as `state` (`open`, `deadlinePassed`, `begun`, `ended`, `cancelled`), `gathering`, `firstName`, `response`, `attendees` (absent once ended or cancelled) and `calendar`. It accepts a departure equal to the arrival and refuses one before it. Nothing on the server changes.

The foundation already built `Section`, `DayStrip`, `PresenceBar`, `DayLabels`, `Alert`, `RadioGroupChoice` with its `detail` line, `NativeSelect` with its own chevron, the `DatePicker` and the reading width. The prototype of the redesign decides layout, texts and states. A feature the page has today and the prototype does not draw stays.

## Goals / Non-Goals

**Goals:**

- Every state of the page as the prototype draws it, for gatherings of 1, 3, 7 and 14 days.
- No horizontal scrolling at 390 px with 200 % text and at 320 px with 150 %.
- Every row of the open findings built or rejected with a reason, see the table below.

**Non-Goals:**

- Changes to routes, data, validation or mails. The mails follow in their own change.
- Contact and a new link on the invalid link page (#130, #128).
- Attendees after the end of a gathering. The server leaves them out on purpose, and the prototype shows them there only because its data is fixed.

## Decisions

### The form reveals its questions

The form holds a status that may be empty. With a stored response it starts from the stored values. Without one nothing is chosen and only the question for the status shows. This follows the prototype and stops the form from looking finished before the member has said anything. The alternative, all questions open with "accepted" chosen, is today's state and the source of the finding that the page is long.

### Period as choice plus date picker and time field

"Wann bist du da?" is a choice group of two options. "Nur zeitweise" opens two `fieldset` groups with a visible `legend`, each holding the existing `DatePicker` for the day and the existing time field. The prototype draws selects here. They are rejected, because nobody should have to pick a time from a long list, and the date picker already offers only the days of the gathering. A gathering of one day leaves out both date pickers, and its legends read "Ankunft" and "Abfahrt" after the second line of the option. The preview is the existing `PresenceBar` with `DayLabels`.

Each end is held as a value or as unstated. An unstated end shows the default of the prototype in its fields and is sent as null until the person changes one of its fields. That keeps a stored response with one end unchanged.

### Order of arrival and departure

The form checks the order on each change. A departure at or before the arrival sets `aria-invalid` on the time of departure, shows the error message with `aria-describedby` and hides the preview. Equal times count as wrong, as in the prototype, although the server accepts them. A response stored with equal times opens with the message and can be saved only after a fix. The date picker of the departure disables the days before the day of arrival. When a change of the arrival moves the day of departure, a polite live region states the new day. Without date pickers the message drops "oder einen späteren Tag", because there is no day to choose, and names the fields as the one-day form labels them. An unstated end puts no limit on the other, because it stands for the edge of the gathering.

### Saved, returned and closed views

The route decides the view. `open` with a stored response shows the summary "Deine Antwort", and "Antwort ändern" swaps in the form with the focus on its question. A save swaps the form for the same summary with a success alert, whose heading takes the focus. The summary is a `dl` that turns into one column when the page is narrow.

The summary lists the period with `formatPeriod`, so it follows the requirement "Period in words" of `user-interface`. The prototype lists the period from the labels of its selects, which would add the date for 3 days. The requirement of the foundation wins over that detail of the prototype.

`deadlinePassed` shows the heading, the last day, the own response and a single button "Ich sage ab" with `aria-pressed`. A one-option radio group would announce a choice that is no choice. Pressing it reveals the comment and "Absage speichern". A member who declined sees no button. After a late decline the summary shows without "Antwort ändern".

`cancelled`, `begun` and `ended` show a heading, a sentence and the own response from the prototype. The tab title of a cancelled gathering starts with "Abgesagt: " like the mail, so `PageTitle` takes the title of the tab apart from the heading.

### Title inside the first section

`PageTitle` gains a form that renders inside a section, so the response page and the invalid link carry the heading in their first section. The root layout keeps focusing the `h1` after a route change. Pages with navigation keep the current form.

### Organizer page

The page of an organizer keeps the form open, as decided for this change. After a save a success alert "Antwort von Name gespeichert." stands above the save button in a live region. Its header, the status badge and the link section stay. The link section shows its result and its failure as alerts. The rule for pages about one gathering does not apply, because the page is about one invitation.

### Dates of the deadline

The page uses "bis einschließlich" everywhere, because the last day to answer is included. Without a deadline the last day to change is the day before the first day, so the same sentence works for both. The mails keep their wording until the change of the mails.

### Calendar download

`CalendarDownload` stays a section between the response and "Wer kommt", as today. Its failure becomes an error alert. The prototype has no place for it, and removing it would take a working feature from members.

### Attendees

`Attendees` shows "Dabei (n)" and "Vielleicht (n)" as `h3` with a `ul` each, under the `h2` "Wer kommt", and the counts of declined and pending below. A heading with an empty list is left out. The "more" button stays per list, so a long list keeps its length.

### Language switch

`LanguageSwitcher` uses the default size of `NativeSelect`, 2.75rem high. The sign-in pages share it and gain the same size.

### Architectural significance

No decision is architecturally significant. Each one shapes what a member or organizer sees on a page. An operator configures nothing new, and a running instance stores, serves and validates exactly what it does today. The change drafts no record.

### arc42

No section changes. The scenario "Calendar by keyboard" in `10-quality-requirements.md` stays true, because the response form keeps the date picker. No section names the layout of the response page.

## Open findings

Each row of the brief of the response page.

|Finding|Verdict|
|-|-|
|Departure before arrival without a message, 18:00 to 15:00 as default of one day|Built. Message, `aria-invalid`, hidden preview, focus on save, disabled days, 10:00 to 18:00 for one day|
|One day shows day fields with one option|Built. One day shows only two time fields, labelled "Ankunft" and "Abfahrt"|
|Arrival and departure as two pairs with a preview|Built as pairs with the preview from `PresenceBar` and `DayLabels`. Each pair keeps the date picker and the time field instead of the selects of the prototype, so that nobody picks a time from a list. The summary names day and time|
|Visible labels "Anreise" and "Abreise"|Built as `legend`|
|Pairs not tied to their fields, silent move of the departure|Built. `fieldset` with `legend`, live region for the move|
|Cut times and horizontal scrolling at 200 %|Built. Fields and choices wrap, the summary goes to one column. Measured at 390 px with 200 % and 320 px with 150 %|
|Three options of the beds wrap to four lines at 150 %|Built. The group takes two columns when three do not fit|
|No check mark on Ja, Vielleicht and Nein|Rejected. Each option carries its own sign, and the requirement "Choice group" leaves out the check mark then. The bar at the bottom and the surface carry the choice in greyscale|
|Saved state with values, deadline and "Antwort ändern"|Built|
|Own acceptance missing from "Dabei" after saving|Built. The page refetches after a save, a test proves the name shows|
|Return as "Deine Antwort"|Built as the summary without the alert|
|Deadline passed asks on and offers only "Nein"|Built with heading, own response, "Ich sage ab" and "Absage speichern"|
|Two wordings of the deadline|Built. "bis einschließlich" everywhere|
|Cancelled: empty paragraph and tab title|Built. "Abgesagt: " in the tab, "Du musst nichts weiter tun.", no empty paragraph|
|State "vorbei"|Built|
|Invalid link without fright and jargon|Built with the text of the prototype and no action|
|"Dabei" and "Vielleicht" as headings with lists|Built|
|Comment without a group|Built as one label "Kommentar (freiwillig)"|
|Count of beds and free seats|Built. "Wie viele Betten?" and the existing question for seats|
|Sentence on changes right above "Antwort speichern"|Built|
|Long heading at 150 %|Built. The heading hyphenates, checked at 390 px|
|"Montag bis Sonntag, 14 Tage" on "Die ganze Zeit"|Built. From 8 days the line names the dates, such as "5. bis 18. Juli"|
|Arrow of the selects|Already done. `NativeSelect` of the foundation draws its own chevron. The response form has no select, and the form of a member is its own change|
|Hints that only organizers read the comment and see the car|Built. Requirement changed, both keys and their tests removed|
|"So sehen dich die Organisatoren:" removed, bar without explanation|Kept as in the prototype. Whether members drag the bar needs a test with an ensemble|
|Rule "page about one gathering"|Built as a requirement of `user-interface`|
|Rule "title in the first section"|Built as a requirement of `user-interface` and applied to the response page and the invalid link. The sign-in pages follow in their change|
|Failed save as bare paragraphs|Built as error alerts in live regions, also for the calendar and the organizer page|
|Target "English" only 64 by 32 px|Built. The language switch has the height of a control|
|Desktop at 7 days never reviewed|Built. Screenshots at 1280 px with 7 days in the pull request|

## Risks / Trade-offs

- [The form opens empty, which changes every test that saves at once] → The tests choose the status first. The end-to-end test follows the new flow.
- [Equal arrival and departure pass the server but not the form] → The form explains the problem, and a stored case is rare and fixable in one step.
- [The language switch grows on the sign-in pages too] → It meets the size of controls there as well, and the sign-in change builds on it.
- [Screen readers, Windows with forced colours, the largest text on a phone] → Only people with real devices can check these. The pull request names them as open.

## Migration Plan

None. The client ships with the server as before, and no stored data changes.
