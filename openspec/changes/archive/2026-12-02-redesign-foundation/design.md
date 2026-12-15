# Design

## Context

See proposal.md for the motivation. This section holds what the current code fixes.

- `client/src/index.css` holds the tokens of shadcn/ui with the neutral base colour. Only `--primary`, `--primary-foreground`, `--input` and `--ring` differ from the defaults. It also holds tokens for a sidebar and for charts that no component of the project uses.
- `client/components.json` sets the style `radix-nova` on the package `radix-ui`. The folder `client/src/components/ui/` holds 18 components, among them `alert`, `badge`, `button`, `radio-group` and `toggle-group`.
- `RootLayout` fills the header with the primary colour and limits header and content to `max-w-5xl`. Routes add `max-w-xl`, `max-w-md`, `max-w-prose` and `max-w-sm` on their own. Only `OverviewTable` uses a container query. Three files switch columns with the screen breakpoint `sm`.
- Every weight in the pages is `font-semibold`. Literata is loaded upright only.
- `StatusBadge` shows the four statuses as filled badges with an icon. `Button` and `Alert` have a variant `destructive`. The buttons that delete a member and cancel a gathering use it. No page uses the variant of `Alert`. Fourteen places report a failed action as a paragraph with `role="alert"`, two of them in the error colour.
- The module `mail` of the server stores the HTML part that the calling module built. `invitations` builds the invitation, the reminder and the cancellation and `access` the sign-in link, each as a row of paragraphs. `mail::enqueue` is the one function through which every mail enters the outbox.
- The route of the response page has a component `DayStrip` that shows one tile per day with weekday, date and month and wraps for a long gathering. The overview has a component `Period` that draws a small bar in the soft text colour next to the period in words. `Attendees` marks a tentative name with a dashed edge.
- The catalogs hold three series of words for a status, each used in one place. They hold "braucht eins", "bietet eins", "eins mehr als gesucht" and "eins weniger als gesucht" for one bed. The confirmations of "Neu senden", "Link widerrufen", the buttons that invite members and "Anmeldelink senden" do not repeat the verb of their button. The copy button in a row of the list of members does not name the member.
- `client/e2e/contrast.e2e.ts` measures the contrast of control edges and the focus ring in both colour schemes. Each page passes axe in its integration test.

Constraints: every control comes from a shadcn component, sizes are in `rem`, the Content Security Policy allows no other origin for fonts or styles, and `pnpm run lint` and the Rust lints fail on any warning. An unused public function of a module of the server is such a warning.

## Goals / Non-Goals

**Goals:**

- One set of tokens, widths and shared blocks that the changes for the response page, the overview, the lists, the forms, the sign-in pages and the mails build on without touching each other's files.
- Every rule holds for a gathering of 1, 7, 8, 14 and 30 days.
- The existing checks for contrast, axe and reflow stay green on every page while the pages keep their old structure.

**Non-Goals:**

- No page changes its structure or its states. The texts named under "Texts" change. The day strip of the response page and the bar of the overview are replaced where they stand.
- No setting for branding. The primary token stays the single place where a brand colour would enter.
- No switch from Radix to Base UI. Nothing in this change needs a component that only Base UI offers, and a switch would rewrite 18 components for no rule of the capability.
- No manual theme switch. The client keeps following the operating system.

## Decisions

### The cut: rules, tokens, layout and blocks that two groups of pages share

The change holds what every later change needs and nothing that one group of pages owns.

|Part|In this change|Reason|
|-|-|-|
|Tokens, type, edges, focus|yes|They are global. A later change cannot introduce them for one page only.|
|Header, two widths, section that is a card or runs edge to edge|yes|Every route sits in them.|
|Alert, choice group, chips, status signs|yes, restyled in place|They exist as shadcn components with callers on several pages.|
|Day strip, presence bar, period in words|yes, as shared components that replace the day strip of the response page and the bar of the overview|Response page, forms and overview need them. Whichever change came first would own them and block the others. The two existing uses let a browser test their layout.|
|Frame of mails|yes|All four mails pass through one function. The frame needs no change to their content.|
|Tone, names of actions and status words|yes|They are rules for every text. The change corrects every text that breaks them today.|
|Tally bar, date block of the gathering list, button that withdraws a deletion, search with shortcut, paging|no|One group of pages uses each. Its change designs it against the rules.|
|Removal of the two privacy hints on the response page|no|Requirement, catalog texts and tests belong to the response page.|

Alternative considered: rules and tokens only, with every block built by its first page. It keeps this change smaller, but the day strip and the presence bar would then land with one page change, and the factory could not build the page changes side by side.

Alternative considered: every block of the redesign in this change. A block with one caller would be designed without that caller and changed again with it.

Not architecturally significant. It orders work and changes no structure of Adunata.

### Token values

The tokens keep the names of shadcn/ui, so the copied components need no rename. New are `--selected`, `--destructive-soft`, `--warning` with `--warning-soft` and `--success` with `--success-soft`. `@theme inline` exposes each under its name.

|Role|Token|Light|Dark|
|-|-|-|-|
|Page|`--background`|`#eef1f2`|`#10161a`|
|Surface|`--card`, `--popover`|`#ffffff`|`#1a2329`|
|Text|`--foreground`, `--card-foreground`, `--popover-foreground`|`#17232b`|`#f1f4f5`|
|Soft text|`--muted-foreground`|`#55646d`|`#a9b6bd`|
|Separator|`--border`|`#c9d1d6`|`#36434b`|
|Edge of a control|`--input`|`#7c8a93`|`#7f8d96`|
|Primary|`--primary`|`#2f4a5a`|`#9cc3d5`|
|Text on primary|`--primary-foreground`|`#ffffff`|`#0d1b22`|
|Selected surface|`--selected`|`color-mix(in srgb, var(--primary) 12%, var(--card))`|same formula|
|Focus|`--ring`|`var(--foreground)`|`var(--foreground)`|
|Error|`--destructive`|`oklch(0.5 0.2 29)`|`oklch(0.66 0.21 29)`|
|Error surface|`--destructive-soft`|`oklch(0.95 0.03 29)`|`oklch(0.27 0.06 29)`|
|Warning|`--warning`|`oklch(0.52 0.12 75)`|`oklch(0.8 0.13 80)`|
|Warning surface|`--warning-soft`|`oklch(0.95 0.05 85)`|`oklch(0.3 0.05 80)`|
|Success|`--success`|`oklch(0.48 0.12 150)`|`oklch(0.78 0.13 150)`|
|Success surface|`--success-soft`|`oklch(0.95 0.04 150)`|`oklch(0.28 0.05 150)`|

`--accent` takes the value of `--selected`, because the copied components use it for hover and for the focused entry of a menu. `--secondary` and `--muted` take the value of `--background`, so that a table head, a zebra row or a tag of a page that still has its old structure stays neutral and does not look chosen. Their foregrounds take the value of `--foreground`. The tokens for the sidebar and the charts go, because nothing uses them.

The formula for `--selected` gives `#e6e9eb` in the light and `#2a363e` in the dark scheme. Soft text on it reaches about 5:1 in the light and 6:1 in the dark scheme. It keeps the rule that a brand colour enters through the primary token alone.

Alternative considered: a fixed value for `--selected`. A second brand value would then exist and the rule of the architecture documentation would break.

Not architecturally significant. An operator sets no colour, and the rule that the primary token alone carries the brand stays as it is.

### Type and edges

- `index.css` also imports the italic file of Literata. `--font-heading` and `--font-sans` stay.
- The base layer sets `b` and `strong` to 600 and headings to the serif typeface with the weight 650. Sizes: `h1` 1.625rem, `h2` 1.125rem, heading of a group 1rem, small text 0.875rem, labels of days and shortcut hints 0.75rem.
- `--radius` becomes 0.5rem and `--radius-xl` is set to 0.75rem instead of the factor of the scale. Controls use `rounded-lg`, cards `rounded-xl`.
- The components in `ui/` change their classes for weight, edge colour, height and focus once. Pages replace `font-semibold` according to the rule for weights. The focus style is `outline-2 outline-offset-2 outline-ring` instead of a ring.
- The components in `ui/` lose `shadow-*`, `backdrop-blur-*`, `tracking-widest` and every animation while `prefers-reduced-motion` is set. `Popover`, `DropdownMenu` and `Dialog` keep their edge of 1 px. Their open and close animations stay, because they answer an action.
- A disabled control keeps a solid edge and shows its text in the soft text colour, because a dashed edge means cancelled or inactive.
- The variant `link` of `Button` and every anchor take the text colour, the weight 500 and an underline.
- The variant `destructive` of `Button` goes. The two delete actions use the default secondary look. The variant `destructive` of `Alert` becomes `error`. The two paragraphs that report a failure in the error colour take the text colour, like the twelve others. They stay paragraphs, because each is a live region that is empty until a failure. The change for a page turns its failure message into an error alert where the page has room for one.

Not architecturally significant. These are values of the look.

### Two widths and the switch to columns

`@theme` defines four container sizes. Tailwind turns each into `max-w-*` and into a container query variant, so no file states a number.

|Name|Value|How it was measured|
|-|-|-|
|`reading`|34rem|Body text of 1rem in Source Sans 3 averages 6.75 px per character in German and English sample texts. The width includes the gutter of 1rem per side. The card is 32rem wide and holds 70 characters per line with its padding of 1.25rem.|
|`listing`|64rem|A row of the overview needs 13rem for the name, 9rem for the longest status with its sign, 21rem for a presence bar of 14 days at 1.5rem per day and 16rem for details. Three gaps of 0.75rem and a padding of 1rem per side make 63.25rem.|
|`columns`|44rem|The narrowest form of the same row: 9rem, 9rem, 10.5rem for 7 days at 1.5rem and 10rem, plus gaps and padding, makes 42.75rem.|
|`field`|24rem|The search field of a list. A name of a member fits with room to spare.|

The width of a presence bar column is `clamp(10.5rem, days × 1.5rem, 21rem)`. A gathering of more than 14 days therefore has narrower days in the bar, and the period in words carries the date.

A route states its width in `staticData` of TanStack Router, `reading` or `listing`, with `listing` as the default. `RootLayout` reads it from the deepest match and gives header, content and footer that width. The query container is a wrapper around `main` that spans the whole viewport and has no padding, because a container query measures the content box. A container that carried the maximum width and the gutter could never report the full width. `main` inside it carries the maximum width and the gutter. A shared component `Section` is a card when that container is at least as wide as the named size and runs edge to edge otherwise. For a reading page the size is `reading`, for a listing page `columns`. A list is a container of its own and uses the variant `@columns:` for its columns. A block of running text on a listing page takes `max-w-reading`.

The screen breakpoints `sm` in `MemberForm`, `GatheringForm`, `ResponseForm`, `RootLayout`, `PageTitle` and `AccountMenu` go or become container variants.

Alternative considered: screen breakpoints. A list inside a narrow container would then show columns that do not fit, which is what enlarged text causes today.

Alternative considered: a wrapper component per width instead of `staticData`. The header sits outside the route and could not follow the width.

Not architecturally significant. It is layout of the client.

### Shared blocks

|Block|Built from|Notes|
|-|-|-|
|`Section`|new, plain `section`|Card or edge to edge as described above.|
|Alert|`ui/alert`|Variants `error`, `warning` and `success` with the icons `CircleAlert`, `TriangleAlert` and `CircleCheck` of lucide. `CircleAlert` in the error colour also marks a field error in `ui/field`, whose message takes the text colour. Icons are `aria-hidden`. The component sets no role. A result is announced by a live region that exists before its content, with `role="status"` for a success and `role="alert"` for an error, as the saved line of the gathering form already does. That line becomes a success alert inside its region.|
|Choice group|`ui/radio-group-choice`, with its grid as a variant of `ui/radio-group`|A variant that renders each item as a button with an optional sign and a second line. Radix supplies roving focus and arrow keys. Grid with `repeat(auto-fit, minmax(6rem, 1fr))`.|
|Chips|`ui/toggle-group` for independent chips, `ui/radio-group-chip` for single choice|One look for both.|
|Status sign|`StatusBadge`|A round sign of 1.25rem and the word. The filled badge goes.|
|`DayStrip`|moves from the route of the response page to `client/src/components/`|Switches to the short form when its measured width leaves less than 2.5rem per day, because the threshold depends on the number of days and a container query cannot read it. Takes the first day, the last day and whether the gathering is cancelled. The response page keeps its one use.|
|`PresenceBar` and `DayLabels`|new in `client/src/components/`, used by `Period` of the overview in place of its bar|Take the days of the gathering, arrival and departure and whether the response is tentative. A pure function chooses the labels from the days and the width of the bar in rem, and `DayLabels` gives it the measured width. Day dividers and the hatching are repeating background patterns. Under `forced-colors` the bar sets `forced-color-adjust: none` and `CanvasText`.|
|Period in words|new function in `client/src/l10n/`, used by `Period` of the overview|Uses the date formatting of the browser, as every date of the client does.|
|Tentative name|`Attendees`|A solid edge and the sign for tentative before the name, in place of the dashed edge.|

Not architecturally significant. These are components of the client.

### Frame of mails

`mail::enqueue` wraps the HTML part in the frame before it stores it. The struct `Mail` gains the field `language`, which each caller already knows from the member. The frame is one function in the module `mail` that returns the document with the escaped subject as its title, the attribute `lang`, the meta element `color-scheme` with `light dark`, a style element with the rules for the dark scheme, for links and for screens up to 480 px, and a table of at most 560 px with `role="presentation"` that holds the given HTML part. Inline styles carry the light values, so a mail client that drops the style element shows the light card.

The frame uses the hex values of the roles page, surface, text and separator from the table above as constants of the module. It uses the fonts of the device. Links take the text colour of the scheme and keep their underline, because the default blue of a mail client is hard to read on the dark surface. The legal links stay where `invitations` puts them today. The plain text part does not change.

The change for the mails will add heading, day strip and button inside this frame. Two rules already hold for it. The button takes its colours from the colour scheme and never from the width of the screen. Headings in a mail use the serif font of the device, which has no weight between 400 and 700, so a mail may use 700 where a page uses 650.

Alternative considered: each module wraps its own mail. Two modules would repeat the frame, and a new mail could forget it.

Alternative considered: a template engine. The frame is one string with four slots, and every new dependency needs a reason that this does not give.

Not architecturally significant. The outbox, the two parts of a mail and the escaping of entered values stay as [ADR 0006](../../../../docs/decisions/0006-outbox-for-mail.md) and the mail concept describe them.

### Texts

- The three series of words for a status stay as they are. Each keeps its place, as the requirement "Words for a status" names it.
- `overview-bed-surplus` and `overview-bed-shortage` name the bed, as in "ein Bett mehr als gesucht".
- `invitation-resent` and `invitation-revoked` repeat the verb of their button, as in "Neuen Link an { $name } gesendet." and "Link von { $name } widerrufen." `invitations-sent` says "eingeladen" after the buttons that invite, and `sign-in-sent` says "gesendet" after "Anmeldelink senden".
- `members-copy-mail` names the member, as the requirement "Icon buttons" asks.
- `day-strip-length` and `day-of-month` are new for the short form of the day strip and the labels above a presence bar. `response-days` goes with the old day strip, because the new one is named by its dates.
- `overview-beds-need` and `overview-beds-offer` name the bed: "braucht ein Bett", "braucht 2 Betten", "bietet ein Bett", "bietet 3 Betten", and the same in English.
- The tests for plural forms on the server and in the client follow.

Not architecturally significant. These are values of the catalogs.

### Rules that wait for their page

Some rules of the redesign can only be shown on a rebuilt page. A requirement that no page meets when this change is archived would fail its verification. The change for the first page that shows such a rule adds it to the capability `user-interface`.

|Rule|First page|
|-|-|
|A page that shows one gathering shows its place in italics, its title and its day strip.|Response page|
|A page without navigation carries its title inside the first section. A page with navigation carries it on the page colour above the first section.|Response page|
|A list that a filter or a search leaves empty names the cause and offers to reset both.|Overview|
|A stacked row shows name and status on its first line and lets a long status wrap.|Overview|
|No dialog asks "Are you sure?" before a deletion. The action can be withdrawn instead.|Form of a member|
|No avatars or circles with initials stand in for names. No row of equally weighted number cards sums up a page.|Overview|

Not architecturally significant. It orders work.

### Checks

- A unit test on the server reads both catalogs and fails on an exclamation mark.
- `contrast.e2e.ts` gains the alert signs against their surfaces, the primary edge of a chosen option against the selected surface and the focus outline in the text colour, in both colour schemes.
- A new end-to-end test walks the pages it can reach and asserts that no element has a computed colour, background or border in one of the three alert colours, apart from an alert, a sign and an invalid field.
- Integration tests of the shared blocks cover what needs no layout: the cells and labels for 1, 7, 8, 14 and 30 days, accessible names, keyboard use of the choice group and axe. A unit test covers the function that chooses the labels for a given width.
- End-to-end tests cover what needs a layout: the day strip of a gathering of 7 days on the response page at 320 px with the text at 200 %, and the labels above the bars of the overview.
- Tests of the module `mail` cover the language, the escaped title, the absence of any network reference and that the stored HTML part still holds the content the caller gave.

Not architecturally significant. Tests are not architecture.

### Reviewer for visual design

`.claude/agents/reviewer-ui.md` tells the reviewer to match a change with its neighbours. During the redesign the neighbours show the old structure. The file changes to name the capability `user-interface` as the measure, with the neighbours as the second source. The capability exists under `openspec/specs/` only after the archive, so this change is archived on its own right after its merge and before a change for a page starts.

Not architecturally significant. It is tooling of the factory.

### No decision record

No decision above affects the structure, a quality attribute, a dependency, an interface or a construction technique of Adunata. The change keeps every library of [ADR 0008](../../../../docs/decisions/0008-client-libraries.md). It drafts no record.

## Affected arc42 sections

|Section|Change|
|-|-|
|[Cross-cutting concepts, User interface](../../../../docs/arc42/08-cross-cutting-concepts.md#user-interface)|The introduction links to the capability `user-interface` for the values. The token rule reads "the semantic tokens of `client/src/index.css`" and adds that the selected surface derives from the primary token. The focus rule keeps 3:1. The `rem` rule names mail as the exception. Three rules are new. Alert colours appear only on alerts, signs and invalid fields. Every page has one of two named widths. Layout follows the width of the container and not of the screen.|
|[Cross-cutting concepts, Mail delivery](../../../../docs/arc42/08-cross-cutting-concepts.md#mail-delivery)|A new sentence says that the module `mail` puts every HTML part into one frame with the language of the recipient when the mail enters the outbox.|
|[Quality requirements, Localization](../../../../docs/arc42/10-quality-requirements.md#localization)|The scenario "Plural forms" quotes the new texts for one bed and links to `bundle.integration.test.ts`, where the test of the client lives.|
|[Glossary](../../../../docs/arc42/12-glossary.md)|It gains the terms day strip, presence bar, reading width and listing width.|

Sections 3, 5, 6, 7 and 9 do not change. No building block, interface, scenario of cooperation or way of running Adunata changes.

## Risks / Trade-offs

- [Every page changes its look at once and keeps its old structure] → The mixed state on `main` is accepted. The tasks run contrast, axe and reflow on every existing page before the change is done.
- [The copied shadcn components drift further from their source] → Changes stay in class strings and variants. No component changes its structure or its props, so a newer copy can still replace it.
- [`color-mix` for the selected surface may miss the contrast of the soft text on it] → The task for the tokens measures soft text and text on `--selected` in both schemes and adjusts the share of the primary colour.
- [The response page and the overview show the new day strip and bar inside their old structure] → Both replace a block of the same job and the same place. The mixed state on `main` is accepted.
- [The numbers for the widths come from sample texts] → The task for the widths repeats the measurement in the built overview with 14 days and with the longest English status.
- [Mail clients differ in their support for style elements and dark schemes] → Inline styles carry a complete light layout. A person checks the frame in common mail clients before the change for the mails builds on it.
- [Mails in the outbox during an update have no frame] → They go out with their old HTML part, which stays valid.
- [Checks in Chromium only] → Forced colours on Windows, real screen readers and real mail clients stay manual checks, listed under "Open Questions".

## Migration Plan

One pull request. No migration of the database and no change of a setting. A rollback is the revert of that pull request.

## Open Questions

- Does the forced-colours style of the presence bar hold in a real contrast theme of Windows? Chromium only emulates it.
- Do screen readers announce the choice group and the alert as the tests of the accessibility tree suggest?
- How do common mail clients show the frame in the dark scheme?

A person answers these with real devices. None changes a requirement of this change.
