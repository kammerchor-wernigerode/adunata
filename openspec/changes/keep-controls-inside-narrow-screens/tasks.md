## 1. Overview buttons

- [x] 1.1 Give the trigger "invitations-choose" in `InviteMembers.tsx` the classes `h-auto min-h-11 whitespace-normal` next to `px-0`, and add `min-w-0` wherever a flex or fieldset parent keeps it from shrinking
- [x] 1.2 Give the link in `DownloadOverview.tsx` the same classes so its label wraps
- [x] 1.3 Add an end-to-end check of the overview in German at 390 px with 200 % text while at least one active member is uninvited: the page does not scroll sideways and both controls are at least 44 px high

## 2. Language select

- [x] 2.1 Change `LanguageSwitcher.tsx` (and `RootLayout.tsx` only if needed) so the select keeps the width of its chosen option and label and select wrap onto a line of their own when the row lacks space
- [x] 2.2 Add an end-to-end check of the sign-in page in German at 390 px with 200 % text: the page does not scroll sideways and the width the chosen option's text needs fits inside the select (for example measured with a canvas or a hidden span), a measure that fails without 2.1; repeat for English

## 3. Verify

- [x] 3.1 Confirm both new checks fail without the fixes of 1.1, 1.2 and 2.1
