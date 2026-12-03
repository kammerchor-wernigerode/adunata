## Context

The forms already fixed this overflow with `h-auto min-h-11 whitespace-normal` on a button and `min-w-0` on a `FieldSet` that holds such buttons. `InviteMembers.tsx` gives the trigger only `px-0` and `DownloadOverview.tsx` gives its link no class. `LanguageSwitcher.tsx` puts label and `NativeSelect` in a row inside the header of `RootLayout.tsx`. The select has `w-full min-w-0` in a wrapper that may shrink, so it clips "Deutsch" inside its own box. `client/e2e/invitation.e2e.ts` checks the overview at 200 % only in English and after everyone is invited.

## Goals / Non-Goals

**Goals:** the three controls stay inside a 390 px page at 200 % text, and checks catch a regression.

**Non-Goals:** the name of the ensemble in the header (#131), checks on real devices, other controls unless the new checks reveal them on these two pages.

## Decisions

- Buttons wrap their label instead of shrinking the text, because the text size is the reader's choice. Taken from the issue. Reuse the classes `h-auto min-h-11 whitespace-normal` of the form buttons.
- A select cannot wrap its text, so the header wraps instead. The switcher keeps the select from shrinking below its content, for example with `shrink-0` on the wrapper, and lets label and select wrap onto a line of their own. The builder picks the exact classes.
- The new checks run in German, because the English labels are short enough to pass without the fix. The overview check keeps one active member uninvited, so that the trigger shows.
- The sign-in check also checks that the text of the chosen option fits inside the select, because a select that clips inside its own box does not widen the page.
- The checks follow the pattern of `client/e2e/invitation.e2e.ts`: set `document.documentElement.style.fontSize = '200%'`, wait for fonts and compare `scrollWidth` with `clientWidth`. Placing them in a new file or in an existing one is the builder's call.

None of these decisions is architecturally significant, because an operator and a running instance notice no change of structure, only layout of three controls. No record is drafted.

## arc42

No section changes. The user interface concept in `docs/arc42/08-cross-cutting-concepts.md` already demands reflow at enlarged text.

## Risks / Trade-offs

- The header is shared by every page without navigation. A wrap there changes all of them. The sign-in check covers the common case.
