/// <reference lib="dom" />
import { randomBytes } from 'node:crypto'
import { AxeBuilder } from '@axe-core/playwright'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'
import { session } from './session.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US', storageState: session })

type Member = { id: number; firstName: string; lastName: string; mail: string }

async function shortlistableMembers(page: Page, lastNames: string[]): Promise<Member[]> {
  const tag = randomBytes(6).toString('hex')
  const members: Member[] = []
  for (const [index, lastName] of lastNames.entries()) {
    const data = { firstName: `Noted${index}${tag}`, lastName, mail: `noted-${index}-${tag}@example.org`, language: 'en', sectionId: null }
    members.push(await created<Member>(page.request.post('/api/members', { data })))
  }
  return members
}

function rowOf(page: Page, member: Member): Locator {
  return page.getByRole('checkbox', { name: new RegExp(member.firstName) })
}

async function resize(page: Page, width: number, textSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, textSize)
  await untilSettled(page)
}

async function expectToFit(page: Page, name: string, longText: string): Promise<void> {
  for (const [width, textSize] of [
    [320, ''],
    [390, '200%'],
  ] as const) {
    await resize(page, width, textSize)
    const at = `${name} at ${width} px with text at ${textSize || '100%'}`
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), at).toBe(true)
    const whole = await page.getByRole('main').getByText(longText).first().evaluate((element) => {
      const box = element.getBoundingClientRect()
      return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth + 1
    })
    expect(whole, `long name on ${at}`).toBe(true)
  }
  await resize(page, 1280, '')
}

async function expectAccessible(page: Page, name: string): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await untilSettled(page)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((violation) => violation.id), `${name} in ${colorScheme} mode`).toEqual([])
  }
  await page.emulateMedia({ colorScheme: 'light' })
}

test('organizer shortlists members, takes one out again and sends no mail', async ({ page }) => {
  const longName = 'L'.repeat(100)
  const [stays, leaves] = (await shortlistableMembers(page, [longName, 'Zander'])) as [Member, Member]
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: `Vorhaben ${randomBytes(6).toString('hex')}` } }))

  await page.goto(`/projects/${project.id}`)
  await expect(page.getByText('Nobody shortlisted.')).toBeVisible()
  await page.getByRole('link', { name: 'Shortlist members' }).click()
  await rowOf(page, stays).click()
  await rowOf(page, leaves).click()
  await expect(page.getByText(/^0 of \d+ shortlisted, 2 are added$/).first()).toBeVisible()
  await expectToFit(page, 'page "Shortlist members"', longName)
  await expectAccessible(page, 'page "Shortlist members"')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('[data-slot="alert"]', { hasText: 'Shortlist saved.' })).toBeFocused()

  const section = page.getByRole('region', { name: 'Shortlisted (2)' })
  await expect(section.getByRole('listitem')).toHaveCount(2)
  await expectToFit(page, 'page of the project', longName)
  await expectAccessible(page, 'page of the project')

  await section.getByRole('link', { name: 'Shortlist members' }).click()
  const note = page.getByRole('listitem').filter({ has: rowOf(page, leaves) }).getByText('shortlisted', { exact: true }).locator('..')
  const widthOfNote = await note.evaluate((element) => element.getBoundingClientRect().width)
  await rowOf(page, leaves).click()
  const removedNote = page.getByRole('listitem').filter({ has: rowOf(page, leaves) }).getByText('is removed', { exact: true }).locator('..')
  expect(await removedNote.evaluate((element) => element.getBoundingClientRect().width), 'room of the note after a cleared tick').toBe(widthOfNote)
  await page.getByRole('button', { name: 'Save' }).click()
  const left = page.getByRole('region', { name: 'Shortlisted (1)' })
  await expect(left.getByRole('listitem')).toHaveText([`${stays.firstName} ${longName}`])

  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Probe', places: ['Wernigerode'], start: { date: isoDay(10) }, end: { date: isoDay(10) }, projectIds: [] } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [stays.id, leaves.id] } }))
  for (const member of [stays, leaves]) {
    await linkInNewMail('invitation', member.mail, new Set())
    expect((await mailsTo(member.mail)).size, 'mails to a shortlisted member besides the invitation to another gathering').toBe(1)
  }
})
