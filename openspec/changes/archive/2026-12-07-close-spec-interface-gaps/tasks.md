## 1. Client

- [x] 1.1 In `client/src/routes/invitation/-components/CalendarDownload.tsx` give the hint an `id` from `useId` and the button `aria-describedby` with that `id`
- [x] 1.2 In `client/src/components/AccountMenu.tsx` give the `DropdownMenuLabel` of the language an `id` from `useId` and the `DropdownMenuRadioGroup` `aria-labelledby` with that `id`
- [x] 1.3 In `client/src/components/ResponseForm.tsx` mark the field for the number of beds `required`, as the field for free seats is
- [x] 1.4 Integration tests: the calendar button has the hint as its accessible description, the language radio group in the account menu has the accessible name "Language", and both number fields of the response form are required, extending the existing tests next to each component

## 2. Specs

- [x] 2.1 Check that no code change contradicts the delta specs for remind outcome, rules of the style, links, edges and corners and primary colour, which need no code
