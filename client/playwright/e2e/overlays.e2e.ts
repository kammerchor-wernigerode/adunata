/// <reference lib="dom" />
import { created, isoDay } from './data.ts'
import { tokenColour } from '../support/fill.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

/** Stores a gathering in a project with one member who is notified and pending and one who is not notified yet, so that its overview offers both dialogs. */
async function gatheringWithBothDialogs(page: Page): Promise<number> {
  const [notified, waiting] = await Promise.all(
    ['notified', 'waiting'].map((name) =>
      created<{ id: number }>(page.request.post('/api/members', { data: { firstName: 'Overlay', lastName: name, mail: `overlays-${name}@example.org`, language: 'en' } })),
    ),
  )
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Overlays' } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Overlays', places: ['Wernigerode'], start: { date: isoDay(20) }, end: { date: isoDay(21) }, projectIds: [project.id] } }),
  )
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [notified!.id] } }))
  await created(page.request.post(`/api/gatherings/${gathering.id}/notifications`))
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [waiting!.id] } }))
  return gathering.id
}

async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled))))
}

async function expectLayer(page: Page, dialog: Locator, overlay: Locator) {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(overlay, `backdrop in ${colorScheme} mode`).toHaveCSS('background-color', /^(rgba\(0, 0, 0, 0\.5\)|oklab\(0 0 0 \/ 0\.5\))$/)
    await expect(dialog, `edge in ${colorScheme} mode`).toHaveCSS('border-top-color', await tokenColour(page, '--input'))
    await expect(dialog, `edge in ${colorScheme} mode`).toHaveCSS('border-top-width', '1px')
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

test('every dialog darkens the page behind it and stands out by its edge in both colour schemes', async ({ page }) => {
  const { id } = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Layer', places: ['Wernigerode'], start: { date: isoDay(22) }, end: { date: isoDay(22) }, projectIds: [] } }),
  )
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Layer', lastName: 'Pending', mail: 'overlays-layer@example.org', language: 'en' } }),
  )
  await created(page.request.post(`/api/gatherings/${id}/invitations`, { data: { memberIds: [member.id] } }))
  await page.goto(`/gatherings/${id}`)
  await page.getByRole('button', { name: 'Remind one member' }).click()
  await expectLayer(page, page.getByRole('dialog'), page.locator('[data-slot="dialog-overlay"]'))
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Delete gathering' }).click()
  await expectLayer(page, page.getByRole('alertdialog'), page.locator('[data-slot="alert-dialog-overlay"]'))
})

test('dialogs, popovers, selects and the account menu keep the Content Security Policy and a dialog locks the page behind it', async ({ page }) => {
  const gatheringId = await gatheringWithBothDialogs(page)

  await page.setViewportSize({ width: 1280, height: 300 })
  await page.goto(`/gatherings/${gatheringId}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Overlays' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight), 'page taller than the window').toBe(true)
  const overflowBefore = await page.evaluate(() => getComputedStyle(document.body).overflow)

  await page.getByRole('button', { name: 'Notify line-up (1)' }).click()
  await expect(page.getByRole('dialog', { name: 'Notify the line-up?' })).toBeVisible()
  await expect(page.locator('body'), 'overflow of the page behind the open dialog').toHaveCSS('overflow', 'hidden')
  const scrolledBefore = await page.evaluate(() => window.scrollY)
  await page.mouse.move(5, 5)
  await page.mouse.wheel(0, scrolledBefore > 0 ? -400 : 400)
  await nextFrames(page)
  expect(await page.evaluate(() => window.scrollY), 'scroll position behind the open dialog').toBe(scrolledBefore)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('body'), 'overflow of the page after the dialog closed').toHaveCSS('overflow', overflowBefore)

  await page.getByRole('button', { name: 'Remind one member' }).click()
  await expect(page.getByRole('dialog', { name: 'Remind members?' })).toBeVisible()
  await expect(page.locator('body'), 'overflow of the page behind the open dialog').toHaveCSS('overflow', 'hidden')
  await page.getByRole('dialog').getByRole('button', { name: 'Back' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(page.locator('body'), 'overflow of the page after the dialog closed').toHaveCSS('overflow', overflowBefore)

  await page.setViewportSize({ width: 1280, height: 800 })
  await page.goto('/gatherings/new')
  await page.getByRole('button', { name: /^First day / }).click()
  await expect(page.locator('[role="grid"][aria-label="First day"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('[role="grid"][aria-label="First day"]')).toBeHidden()

  await page.goto(`/gatherings/${gatheringId}`)
  await page.getByRole('combobox', { name: 'Sort by' }).click()
  await expect(page.getByRole('listbox', { name: 'Sort by' })).toBeVisible()
  await page.emulateMedia({ forcedColors: 'active' })
  await expect(page.getByRole('option', { name: 'Name' })).toHaveCSS('outline-style', 'solid')
  await expect(page.getByRole('option', { name: 'Arrival' })).toHaveCSS('outline-style', 'none')
  await page.emulateMedia({ forcedColors: 'none' })
  await page.keyboard.press('Escape')
  await expect(page.getByRole('listbox')).toBeHidden()

  const withoutProject = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Overlays without project', places: ['Wernigerode'], start: { date: isoDay(20) }, end: { date: isoDay(21) }, projectIds: [] } }),
  )
  await page.goto(`/gatherings/${withoutProject.id}/invite`)
  await page.getByRole('button', { name: /Apply a preselection/ }).click()
  await expect(page.getByRole('option', { name: /^All active members/ })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('option', { name: /^All active members/ })).toBeHidden()

  await page.getByRole('button', { name: 'Account of Ada Lovelace' }).click()
  await expect(page.getByRole('menu')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('menu')).toBeHidden()
  await nextFrames(page)
})
