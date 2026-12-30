# Tasks

## 1. Month of the calendar

- [ ] 1.1 Give `client/src/components/DatePicker.tsx` an optional property for an ISO day whose month the calendar opens at while no day is chosen, name it in the docstring of the component and verify that `pnpm run build` in `client/` passes without a warning
- [ ] 1.2 Keep the first day of the stored gathering in `startNext` of `GatheringForm.tsx` in a state that a refused save does not clear, and pass it to the date picker of the first day only. Verify with a test in `gatherings.integration.test.tsx`, next to the other tests of "Save & add another", that stores a gathering in a later month, saves again without a day and then finds that later month in the calendar of the first day with no day chosen. The test fails without the change
