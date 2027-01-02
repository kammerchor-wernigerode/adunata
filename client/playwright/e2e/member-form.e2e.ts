/// <reference lib="dom" />
import { readFile } from 'node:fs/promises'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { linkInNewMail } from './mailpit.ts'
import { session } from './session.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US', storageState: session })

async function invitedMember(page: Page, mail: string) {
  const member = await created<{ id: number }>(page.request.post('/api/members', { data: { firstName: 'Fanny', lastName: 'Hensel', mail, language: 'en' } }))
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Moved mailbox', places: ['Wernigerode'], start: { date: isoDay(30) }, end: { date: isoDay(30) }, projectIds: [] } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))
  return member.id
}

function fitsItsWidth(element: Locator) {
  return element.evaluate((box) => box.scrollWidth <= box.clientWidth)
}

test('organizer changes the name of a member and grants the role in one save', async ({ page }) => {
  const added = await page.request.post('/api/members', {
    data: { firstName: 'Clara', lastName: 'Wieck', mail: 'clara-wieck@example.org', language: 'en' },
  })
  expect(added.status()).toBe(201)
  const { id } = (await added.json()) as { id: number }

  await page.goto(`/members/${id}`)
  await page.getByLabel('Last name').fill('Schumann')
  await page.getByRole('checkbox', { name: 'Organizer' }).check()
  await page.getByRole('button', { name: 'Save', exact: true }).click()

  await page.getByRole('searchbox', { name: 'Search by name or mail address' }).fill('clara-wieck@example.org')
  const row = page.getByRole('listitem').filter({ has: page.getByRole('link', { name: 'Clara Schumann' }) })
  await expect(row.getByText('Organizer', { exact: true })).toBeVisible()
})

test('a select stays closed while its form saves', async ({ page }) => {
  await page.route('**/api/members', async (route) => {
    if (route.request().method() === 'POST') return
    await route.fallback()
  })
  await page.goto('/members/new')
  await page.getByLabel('First name').fill('Clara')
  await page.getByLabel('Last name').fill('Wieck')
  await page.getByLabel('Mail address').fill('clara@example.org')
  await page.getByRole('button', { name: 'Save' }).click()
  const language = page.getByRole('combobox', { name: 'Language of mail' })
  await expect(language).toBeDisabled()
  const { x, y, width, height } = (await language.boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await expect(language).toHaveAttribute('aria-expanded', 'false')
})

test('new links go to the new address and the link in the old mailbox stops', async ({ page }) => {
  const id = await invitedMember(page, 'fanny-old@example.org')
  const oldLink = await linkInNewMail('invitation', 'fanny-old@example.org', new Set())
  await page.goto(oldLink)
  await expect(page.getByRole('heading', { level: 1, name: 'Moved mailbox' })).toBeVisible()

  await page.goto(`/members/${id}`)
  await page.getByLabel('Mail address').fill('fanny-new@example.org')
  await page.getByRole('button', { name: 'Save', exact: true }).click()
  const question = page.getByRole('dialog', { name: 'Send new links to fanny-new@example.org?' })
  await expect(question).toContainText('One link that went to the old address stops working.')
  await question.getByRole('button', { name: 'Save and send new links' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Members' })).toBeVisible()

  await page.goto(await linkInNewMail('invitation', 'fanny-new@example.org', new Set()))
  await expect(page.getByRole('heading', { level: 1, name: 'Moved mailbox' })).toBeVisible()
  await page.goto('/members')
  await page.goto(oldLink)
  await expect(page.getByRole('heading', { level: 1, name: 'This link is not valid' })).toBeVisible()
})

test('question about new links shows a long address and every German label whole on a narrow screen', async ({ page }) => {
  const id = await invitedMember(page, 'fanny-narrow@example.org')
  await linkInNewMail('invitation', 'fanny-narrow@example.org', new Set())
  await page.addInitScript(() => localStorage.setItem('adunata.locale', 'de'))
  await page.goto(`/members/${id}`)
  await page.getByLabel('Mailadresse').fill(`${'w'.repeat(60)}@example.org`)
  await page.getByRole('button', { name: 'Speichern', exact: true }).click()
  const question = page.getByRole('dialog')
  for (const [width, textSize] of [
    [320, '100%'],
    [390, '200%'],
  ] as const) {
    await page.setViewportSize({ width, height: 844 })
    await page.evaluate((size) => {
      document.documentElement.style.fontSize = size
    }, textSize)
    await untilSettled(page)
    const at = `${width} px with text at ${textSize}`
    expect(await fitsItsWidth(question), `question at ${at}`).toBe(true)
    expect(await fitsItsWidth(page.locator('html')), `page at ${at}`).toBe(true)
    expect(await fitsItsWidth(question.getByRole('heading')), `title at ${at}`).toBe(true)
    for (const label of ['Abbrechen', 'Speichern ohne zu senden', 'Speichern und neue Links senden']) {
      const button = question.getByRole('button', { name: label })
      await button.scrollIntoViewIfNeeded()
      await expect(button, `${label} at ${at}`).toBeInViewport({ ratio: 1 })
      expect(await fitsItsWidth(button), `${label} at ${at}`).toBe(true)
    }
  }
})

test('organizer downloads the data of a member as a file named after the id', async ({ page }) => {
  const id = await invitedMember(page, 'fanny-export@example.org')
  await page.goto(`/members/${id}`)
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Download JSON' }).click()
  const file = await download
  expect(file.suggestedFilename()).toBe(`member-${id}.json`)
  const stored = JSON.parse(await readFile(await file.path(), 'utf8')) as { member: { mail: string }; invitations: { gathering: { title: string } }[] }
  expect(stored.member.mail).toBe('fanny-export@example.org')
  expect(stored.invitations.map((invitation) => invitation.gathering.title)).toEqual(['Moved mailbox'])
})

test('failed export keeps the page and its unsaved entries', async ({ page }) => {
  const id = await invitedMember(page, 'fanny-expired@example.org')
  await page.goto(`/members/${id}`)
  await page.getByLabel('Last name').fill('Mendelssohn')
  await page.context().clearCookies()
  const outcome = Promise.race([
    page.waitForEvent('download').then((download) => download.failure()),
    page.waitForEvent('framenavigated').then(() => 'left the page'),
  ])
  await page.getByRole('link', { name: 'Download JSON' }).click()
  expect(await outcome).toBe('canceled')
  await expect(page.getByLabel('Last name')).toHaveValue('Mendelssohn')
})

test('export of a member with a long name shows its German texts whole on a narrow screen with large text', async ({ page }) => {
  const { id } = await created<{ id: number }>(
    page.request.post('/api/members', {
      data: { firstName: 'Maximiliane'.repeat(5), lastName: 'Oberwiesenthaler'.repeat(4), mail: 'export-narrow@example.org', language: 'de' },
    }),
  )
  await page.addInitScript(() => localStorage.setItem('adunata.locale', 'de'))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/members/${id}`)
  const section = page.getByRole('region', { name: 'Daten exportieren' })
  await expect(section).toBeVisible()
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await page.evaluate(() => document.fonts.ready)
  expect(await fitsItsWidth(page.locator('html')), 'page').toBe(true)
  for (const paragraph of await section.getByRole('paragraph').all()) expect(await fitsItsWidth(paragraph)).toBe(true)
  const link = section.getByRole('link', { name: 'JSON herunterladen' })
  await link.scrollIntoViewIfNeeded()
  await expect(link).toBeInViewport({ ratio: 1 })
  expect(await fitsItsWidth(link), 'label of the link').toBe(true)
  expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44)
})
