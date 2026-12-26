# Tasks

## 1. Focus on the page "Settings"

- [x] 1.1 Add tests to `client/src/routes/_organizer/settings/settings.integration.test.tsx` for the scenarios "Sections fail during the retry of the settings", "Sections fail after the retry" and "Focus moved during the retry of the settings". Reuse `instance`, `failed` and the held answers of the existing retry tests, and let the sections load again through the `queryClient` that `renderApp` returns. Verify that the first two fail on the assertion about the focus before task 1.2. The third passes already and guards the limit.
- [x] 1.2 Pass `alsoReloads={[titleId]}` to the `LoadFailed` below the heading "Details and rules" in `client/src/routes/_organizer/settings/index.tsx`. Verify that every test in `settings.integration.test.tsx` passes with `pnpm exec vitest run src/routes/_organizer/settings/settings.integration.test.tsx` in `client/`.
