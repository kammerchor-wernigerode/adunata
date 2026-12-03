# Design

## Context

`mail::enqueue` wraps the HTML part of every mail in `framed` in `server/src/mail.rs`. The frame holds a style element with a dark section, which today forces `.content`, `.content p` and every `a` to the dark text colour with `!important`. `invitation_mail` in `server/src/invitations.rs` builds invitation and reminder from the keys `invitation-mail-*` and `reminder-mail-*`, `cancellation_mail` builds the cancellation and `sign_in_mail` in `server/src/access.rs` builds the sign-in mail. Each writes plain paragraphs with the link as text. `Localizer::date_span` spells out spans through the catalog, which has month names but no weekdays.

The prototypes are `v9-1/mail-invitation.html`, `mail-invitation-long.html`, `mail-reminder.html`, `mail-cancellation.html` and `mail-sign-in.html` in the redesign folder that the local instructions name. The brief is `pages/mails.md`. The client draws the day strip in `client/src/components/DayStrip.tsx` and the place line of the response page in `client/src/routes/invitation/index.tsx` as location, then month and year of the first day.

The active change `redesign-sign-in` modifies "Sign-in by mail link" of `organizer-access`. This change builds on its text, not on `openspec/specs/`.

## Goals / Non-Goals

**Goals:**
- All four mails follow the prototype inside the existing frame: heading, day strip with the full date below and button where drawn.
- Every part the mails have today stays: plain text part, calendar attachment, legal links in invitation and reminder, escaping of entered values.

**Non-Goals:**
- The structure and widths of the frame. Only its style element gains rules.
- The name of the ensemble (#131), a contact for members (#130), several places (#140).
- Legal links below the card or in cancellation and sign-in mail, as the prototype draws them.
- Outbox, delivery, calendar file, database, API and client.

## Decisions

### The prototype decides layout and texts, never scope

From the issue. Every part the mails have today stays. A requirement of `user-interface` wins over a detail the prototype breaks by accident. Mails have no date or time field, so the rule about date pickers does not apply.

### Head of a mail about a gathering

Invitation, reminder and cancellation show the place line, the title as `h1` in Georgia at 26 px and weight 700, the day strip and the full date in muted text below it. The place line reads like the response page: the location, a comma, then month and year of the first day, such as "Kloster Drübeck, März 2027". The cancellation heading uses the key `invitation-cancelled-tab`, "Abgesagt: " with the title, so heading and tab of the response page cannot drift apart. The sign-in mail shows only its heading, the subject "Dein Anmeldelink für Adunata".

### Day strip in a mail

A table with one row. Up to 7 days it has one cell per day with the short weekday and the day of the month. Above 7 days it has three cells: first day, the number of days from `day-strip-length` in muted text and last day. Every cell gets the same width as a percentage, `100 / cells` rounded down, also for 1 to 7 cells. The numbers use Georgia at 700 and 24 px and do not wrap, so the content cell's `overflow-wrap: anywhere` must not break "28." inside a narrow cell. The mail cannot measure its width, so it switches by the number of days alone. A 7-day strip at 320 px has cells of about 38 px, which hold a two-digit number at 24 px without wrapping. The builder checks this on the rendering of 7 days at 320 px.

The page reads the strip as one image named with the full date. A mail prints that date as text right below the strip, so the strip table carries `role="presentation"` and `aria-hidden="true"` and a screen reader reads the date line once. This is a requirement adapted to mail, recorded in the delta of `user-interface`.

The cancellation strip has a dashed edge and muted text. Each weekday and each number is its own element with `text-decoration: line-through`, so the line runs through the middle of the characters of each, as the prototype draws.

### Full date

New keys spell the full date in the language of the member through the catalog, like `date_span`. Weekday names long and short come from new keys `weekday-1` to `weekday-7` and `weekday-short-1` to `weekday-short-7`.

|Case|German|English|
|-|-|-|
|One day|Freitag, 12. März 2027|Friday, March 12, 2027|
|Same month|Freitag, 12. bis Sonntag, 14. März 2027|Friday, March 12 to Sunday, March 14, 2027|
|Across months|Freitag, 30. April bis Sonntag, 2. Mai 2027|Friday, April 30 to Sunday, May 2, 2027|
|Across years|Donnerstag, 30. Dezember 2027 bis Sonntag, 2. Januar 2028|Thursday, December 30, 2027 to Sunday, January 2, 2028|

Short weekdays read "Mo Di Mi Do Fr Sa So" and "Mon Tue Wed Thu Fri Sat Sun".

### Button

A link styled as a button with inline light values: background `#2f4a5a`, label `#ffffff`, weight 600, padding 13 px 28 px, radius 8 px, no underline. The dark section of the style sets background `#9cc3d5` and label `#0d1b22`. The style element marks it with a class, and the dark rule for links must not reach it, so the existing `a` rule excludes the button or the button rule follows it with higher specificity. The muted lines keep `#55646d` in light and `#a9b6bd` in dark, so the dark rule for `.content p` must not repaint them either. No rule of the 480 px media query touches the button. The builder measures the contrast of the label in both schemes at 390 px and 1280 px. Expected values: white on `#2f4a5a` about 9.3:1 and `#0d1b22` on `#9cc3d5` about 9.3:1.

### Texts

German texts come from the prototype. English texts are decisions of this change and follow the German ones in meaning.

|Place|German|English|
|-|-|-|
|Ask in the invitation|sag uns, ob und wann du kommst. Bitte antworte bis einschließlich 6. März 2027.|tell us whether and when you come. Please answer by the end of March 6, 2027.|
|Reminder with deadline|bitte antworte bis einschließlich 6. März 2027. Von dir ist noch keine Antwort eingegangen.|please answer by the end of March 6, 2027. We have no answer from you yet.|
|Reminder without deadline|von dir ist noch keine Antwort eingegangen.|we have no answer from you yet.|
|Reply by mail, HTML|Antworte über den Knopf. Eine Antwort auf diese Mail kommt bei Adunata nicht an.|Answer with the button. A reply to this mail does not reach Adunata.|
|Reply by mail, plain text|Antworte über den Link. Eine Antwort auf diese Mail kommt bei Adunata nicht an.|Answer through the link. A reply to this mail does not reach Adunata.|
|Button|Jetzt antworten|Answer now|
|Note|Dieser Link ist persönlich. Bitte leite diese Mail nicht weiter, denn er funktioniert ohne Passwort.|This link is personal. Please do not forward this mail, because it works without a password.|
|Calendar|Die angehängte Datei trägt das Treffen in deinen Kalender ein. Damit hast du noch nicht geantwortet.|The attached file adds the gathering to your calendar. That does not answer the invitation yet.|
|Cancellation|Probenwochenende in Kloster Drübeck, 12.–14. März 2027, findet nicht statt. Du musst nichts weiter tun.|Probenwochenende in Kloster Drübeck, March 12–14, 2027, does not take place. There is nothing more for you to do.|
|Sign-in|öffne diesen Link innerhalb einer Stunde, um dich bei Adunata anzumelden. Er funktioniert einmal. Öffne ihn auf dem Gerät, auf dem du arbeiten willst.|open this link within one hour to sign in to Adunata. It works once. Open it on the device you want to work on.|
|Sign-in button|Bei Adunata anmelden|Sign in to Adunata|

The last day keeps the form of "Last day to answer in mails", such as `6. März 2027`, not the numeric date of the prototype. The wording "bis einschließlich" comes from the issue and matches `response-last-day`.

The sentence about the device takes the wording of `sign-in-sent`, as the brief asks ("gleich wie auf der Seite"). The prototype words it as "Er funktioniert einmal, also öffne ihn …".

### States the prototype does not draw

- Without a deadline the invitation reads only "sag uns, ob und wann du kommst." and the reminder the sentence without a deadline above.
- After the deadline the invitation replaces the ask with the sentence of `invitation-mail-deadline-passed`, lowercase after the greeting, and keeps the button. "sag uns, ob und wann du kommst" would contradict that only a decline is left.
- Without a description the separator stays and only the sentence about the calendar file follows it.
- A gathering of one day shows one cell and the single date below.

### Plain text part

It has no heading and no strip, so it opens with the place line, the title and the full date, one per line. Then follow greeting, the sentences of the HTML part in the same order, the full link where the button stands, the note, a line `--` only where legal links follow today, description, sentence about the calendar file and the legal links. Sentences that point at the button use the plain text wording.

### Legal links

They stay where `invitations` puts them today, inside the surface after the content, after a separator. The prototype draws them below the card on all four mails. Moving them would change the frame, and adding them to cancellation and sign-in mail would add scope.

### Open questions settled with a default

- The prototype puts "das" before the title in the cancellation. That only fits some titles, so the sentence starts with the title as entered.
- The prototype pads the card with 28 px. The frame keeps its 20 px, because the frame is out of scope.
- The prototype draws legal links below the card in 13 px. They stay inside the surface at their current size.

### Architectural significance

No decision of this change is architecturally significant. An operator notices nothing new, and the running instance sends the same mails through the same outbox with new content. No record is drafted.

### arc42

`docs/arc42/08-cross-cutting-concepts.md`, section on localization: the server spells out date ranges, full dates and weekday names in mail through the catalog.

## Risks / Trade-offs

- [A sent mail cannot be recalled] → Unit tests assert both links in both parts and the escaping of every entered value in the new markup, including the heading.
- [Mail clients ignore parts of the style] → Inline light values keep the mail readable in the light scheme. Real mail clients, screen readers and Windows in contrast mode stay open checks in the pull request.
- [Narrow cells at 320 px] → Rendering of 7 days at 320 px is a task. Numbers carry `white-space: nowrap`.

## Migration Plan

None. Mails queued before the deploy keep their stored content.
