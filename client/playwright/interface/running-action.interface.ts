/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { untilSettled } from '../support/settled.ts'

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

async function serveInvitePage(page: Page) {
  const gathering = {
    id: 1,
    title: 'Probenwochenende',
    places: ['Wernigerode'],
    description: null,
    start: { date: '2099-03-12' },
    end: { date: '2099-03-14' },
    cancelled: false,
    deadlinePassed: false,
    begun: false,
    ended: false,
    projectIds: [],
    projects: [],
  }
  const counts = { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 }
  const other = { gathering: { ...gathering, id: 2, title: 'Sommerkonzert' }, counts }
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: { upcoming: [other], past: [], projects: [] } }))
  await page.route('**/api/gatherings/1', (route) => route.fulfill({ json: gathering }))
  await page.route('**/api/gatherings/1/counts', (route) => route.fulfill({ json: counts }))
  await page.route('**/api/gatherings/1/invitations', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/gatherings/1/line-up', (route) => route.fulfill({ json: [] }))
  await page.route('**/api/gatherings/2/invitations', () => {})
  await page.route('**/api/projects', (route) => route.fulfill({ json: [] }))
}

function boxes(controls: Locator) {
  return controls.evaluateAll((elements) =>
    elements.map((element) => {
      const { x, y, width, height } = element.getBoundingClientRect()
      return { x: x + window.scrollX, y: y + window.scrollY, width, height }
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
      if (reducedMotion === 'reduce') await expect(page.locator('main li').first().locator('a + span > span > span:not([aria-hidden])')).toHaveText('Saving …')
      else await expect(pressed.locator('[data-slot=spinner]')).toBeVisible()
      await expect(pressed).toBeFocused()
      expect(await boxes(controls)).toEqual(before)
    })

    test('sign of a loading preselection moves nothing on a narrow screen with large text', async ({ page }) => {
      await page.addInitScript(() => {
        localStorage.setItem('adunata.locale', 'de')
      })
      await page.setViewportSize({ width: 320, height: 844 })
      await serveInvitePage(page)
      await page.goto('/gatherings/1/invite')
      const trigger = page.locator('#invite-preselection')
      await expect(trigger).toBeVisible()
      await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%'
      })
      await untilSettled(page)
      const controls = page.locator('#invite-preselection, main fieldset')
      const before = await boxes(controls)
      await trigger.click()
      await page.getByRole('option', { name: /Sommerkonzert/ }).click()
      if (reducedMotion === 'reduce') await expect(page.getByRole('button', { name: 'Lädt …', exact: true })).toBeVisible()
      else await expect(trigger.locator('[data-slot=spinner]')).toBeVisible()
      expect(await boxes(controls)).toEqual(before)
    })
  })
}
