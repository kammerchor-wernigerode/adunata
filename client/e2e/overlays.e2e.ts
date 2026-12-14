/// <reference lib="dom" />
import { expect, test, type Page } from './fixtures.ts'

test.use({ locale: 'en-US' })

function mailpit(): string {
  const url = process.env.ADUNATA_E2E_MAILPIT_URL
  if (!url) throw new Error('ADUNATA_E2E_MAILPIT_URL is missing, run the tests with pnpm run e2e')
  return url
}

/** The path of the newest sign-in link in Mailpit, waiting until its mail arrives. */
async function newestSignInLink(): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt++) {
    const list = (await (await fetch(`${mailpit()}/api/v1/messages?limit=1`)).json()) as { messages: { ID: string }[] }
    if (list.messages.length > 0) {
      const message = (await (await fetch(`${mailpit()}/api/v1/message/${list.messages[0]!.ID}`)).json()) as { Text: string }
      const found = message.Text.match(/\/sign-in#[0-9a-f]{64}/)
      if (found) return found[0]
    }
    await new Promise((resolve) => setTimeout(resolve, 200))
  }
  throw new Error('no sign-in link arrived')
}

function isoDay(offset: number): string {
  const day = new Date()
  day.setDate(day.getDate() + offset)
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`
}

async function created<T>(response: Promise<{ ok: () => boolean; json: () => Promise<unknown> }>): Promise<T> {
  const answer = await response
  expect(answer.ok()).toBe(true)
  return (await answer.json()) as T
}

/** Signs the organizer in. Empties Mailpit first, so that the newest link is the new one and no link of an earlier test. The server sends 3 links to one address in an hour, and invitation.e2e.ts, line-up.e2e.ts and this test take all of them, so a further sign-in times out waiting for its mail. */
async function signIn(page: Page): Promise<void> {
  await fetch(`${mailpit()}/api/v1/messages`, { method: 'DELETE' })
  await page.goto('/sign-in')
  await page.getByLabel('Mail address').fill('organizer@example.org')
  await page.getByRole('button', { name: 'Send sign-in link' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Check your inbox' })).toBeFocused()
  await page.goto(await newestSignInLink())
  await page.getByRole('button', { name: 'Sign in' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Gatherings' })).toBeVisible()
}

/** Stores a gathering in a project with one member who is notified and pending and one who is not notified yet, so that its overview offers both dialogs. */
async function gatheringWithBothDialogs(page: Page): Promise<number> {
  const [notified, waiting] = await Promise.all(
    ['notified', 'waiting'].map((name) =>
      created<{ id: number }>(page.request.post('/api/members', { data: { firstName: 'Overlay', lastName: name, mail: `overlays-${name}@example.org`, language: 'en' } })),
    ),
  )
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: 'Overlays' } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Overlays', places: ['Wernigerode'], firstDay: isoDay(20), lastDay: isoDay(21), projectIds: [project.id] } }),
  )
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [notified!.id] } }))
  await created(page.request.post(`/api/gatherings/${gathering.id}/notifications`))
  await created(page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds: [waiting!.id] } }))
  return gathering.id
}

async function nextFrames(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((settled) => requestAnimationFrame(() => requestAnimationFrame(settled))))
}

test('dialogs, popovers and the account menu keep the Content Security Policy and a dialog locks the page behind it', async ({ page }) => {
  await signIn(page)
  const gatheringId = await gatheringWithBothDialogs(page)

  await page.setViewportSize({ width: 1280, height: 300 })
  await page.goto(`/gatherings/${gatheringId}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Overlays' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight), 'page taller than the window').toBe(true)
  const overflowBefore = await page.evaluate(() => getComputedStyle(document.body).overflow)

  await page.getByRole('button', { name: 'Notify one member' }).click()
  await expect(page.getByRole('dialog', { name: 'Notify members?' })).toBeVisible()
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

  const withoutProject = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Overlays without project', places: ['Wernigerode'], firstDay: isoDay(20), lastDay: isoDay(21), projectIds: [] } }),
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
