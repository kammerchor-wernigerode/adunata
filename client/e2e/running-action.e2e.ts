/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US' })

const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true, sectionId: 1 }
const sections = ['Soprano', 'Alto', 'Tenor'].map((name, index) => ({ id: index + 1, name }))

async function serve(page: Page) {
  await page.route('**/api/session', (route) => route.fulfill({ json: organizer }))
  await page.route('**/api/members', (route) => route.fulfill({ json: [organizer] }))
  await page.route('**/api/members/1', (route) => (route.request().method() === 'GET' ? route.fulfill({ json: organizer }) : undefined))
  await page.route('**/api/organizers', (route) => route.fulfill({ json: [organizer.id] }))
  await page.route('**/api/sections', (route) => route.fulfill({ json: sections }))
  await page.route('**/api/sections/*/move', () => {})
}

function boxes(controls: Locator) {
  return controls.evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { x, y, width, height }
    }),
  )
}

for (const reducedMotion of ['reduce', 'no-preference'] as const) {
  test.describe(`with the motion setting "${reducedMotion}"`, () => {
    test.beforeEach(async ({ page }) => {
      await page.emulateMedia({ reducedMotion })
      await serve(page)
    })

    test('sign of a running save moves no button of the form', async ({ page }) => {
      await page.goto('/members/1')
      const save = page.locator('main form button[type=submit]')
      await expect(save).toBeVisible()
      await untilSettled(page)
      const buttons = page.locator('main button')
      const before = await boxes(buttons)
      await save.click()
      if (reducedMotion === 'reduce') await expect(page.getByRole('button', { name: 'Saving …' })).toBeVisible()
      else await expect(save.locator('[data-slot=spinner]')).toBeVisible()
      await expect(save).toBeFocused()
      expect(await boxes(buttons)).toEqual(before)
    })

    test('sign of a moving section moves neither an arrow nor a row', async ({ page }) => {
      await page.goto('/settings/sections')
      const pressed = page.getByRole('button', { name: 'Move Soprano down' })
      await expect(page.getByText('One member')).toBeVisible()
      await untilSettled(page)
      const controls = page.locator('main li, main li button')
      const before = await boxes(controls)
      await pressed.click()
      if (reducedMotion === 'reduce') await expect(page.locator('main li').first().getByText('Saving …').first()).toBeVisible()
      else await expect(pressed.locator('[data-slot=spinner]')).toBeVisible()
      await expect(pressed).toBeFocused()
      expect(await boxes(controls)).toEqual(before)
    })
  })
}
