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

async function expectToFit(page: Page, name: string, ...parts: Locator[]): Promise<void> {
  for (const [width, textSize] of [
    [320, ''],
    [390, '200%'],
  ] as const) {
    await resize(page, width, textSize)
    const at = `${name} at ${width} px with text at ${textSize || '100%'}`
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), at).toBe(true)
    for (const part of parts) {
      const whole = await part.evaluate((element) => {
        const box = element.getBoundingClientRect()
        return box.left >= 0 && box.right <= document.documentElement.clientWidth && element.scrollWidth <= element.clientWidth + 1
      })
      expect(whole, `${part.toString()} on ${at}`).toBe(true)
    }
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
  await expectToFit(page, 'page "Shortlist members"', page.getByRole('main').getByText(longName).first())
  await expectAccessible(page, 'page "Shortlist members"')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('[data-slot="alert"]', { hasText: 'Shortlist saved.' })).toBeFocused()

  const section = page.getByRole('region', { name: 'Shortlisted (2)' })
  await expect(section.getByRole('listitem')).toHaveCount(2)
  await expectToFit(page, 'page of the project', page.getByRole('main').getByText(longName).first())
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

test('organizer sends the invitations from the shortlist', async ({ page }) => {
  const projectName = randomBytes(6).toString('hex').padEnd(100, 'L')
  const [mia, ben, off] = (await shortlistableMembers(page, ['Adler', 'Zander', 'Grün'])) as [Member, Member, Member]
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: projectName } }))
  const shortlist = (memberIds: number[]) => page.request.post(`/api/projects/${project.id}/shortlist`, { data: { memberIds, removedMemberIds: [] } })
  expect((await shortlist([mia.id, ben.id, off.id])).ok()).toBe(true)

  await page.goto(`/projects/${project.id}`)
  const disabled = page.getByRole('button', { name: 'Send invitations (3)' })
  await expect(disabled).toHaveAccessibleDescription('Create an upcoming gathering first.')
  await expectToFit(page, 'disabled button', disabled, page.locator('#shortlist-invite-reason'))
  await expectAccessible(page, 'page with the disabled button')

  const day = isoDay(10)
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Probe', places: ['Wernigerode'], start: { date: day }, end: { date: day }, projectIds: [project.id] } }),
  )
  const lineUp = (memberIds: number[], removedMemberIds: number[]) => page.request.post(`/api/projects/${project.id}/line-up`, { data: { memberIds, removedMemberIds } })
  expect((await lineUp([off.id], [])).ok()).toBe(true)
  const [invitation] = (await (await page.request.get(`/api/gatherings/${gathering.id}/line-up`)).json()) as { invitationId: number }[]
  expect((await page.request.post(`/api/gatherings/${gathering.id}/line-up`, { data: { takeOff: [invitation!.invitationId], takeBack: [] } })).ok()).toBe(true)
  expect((await lineUp([], [off.id])).ok()).toBe(true)
  expect((await shortlist([off.id])).ok()).toBe(true)

  await page.reload()
  const send = page.getByRole('button', { name: 'Send invitations (2)' })
  const text = page.getByText('Not invited yet')
  await expect(send).toBeVisible()
  await expectToFit(page, 'box "Not invited yet"', send, page.getByText('taken off every gathering'))
  await expectAccessible(page, 'box "Not invited yet"')
  const [beside, textBeside] = [(await send.boundingBox())!, (await text.boundingBox())!]
  expect(beside.x, 'button to the right of the text at 1280 px').toBeGreaterThan(textBeside.x + textBeside.width)
  expect(beside.y, 'button on the line of the text at 1280 px').toBeLessThan(textBeside.y + textBeside.height)
  await resize(page, 390, '')
  const [below, textAbove] = [(await send.boundingBox())!, (await text.boundingBox())!]
  expect(below.y, 'button below the text at 390 px').toBeGreaterThanOrEqual(textAbove.y + textAbove.height)
  await resize(page, 1280, '')

  await send.click()
  const dialog = page.getByRole('dialog', { name: 'Send invitations?' })
  const question = dialog.getByText(`2 members receive an invitation to the project ${projectName} with one gathering by mail.`)
  await expect(dialog.getByRole('button', { name: 'Back' })).toBeFocused()
  await expect(dialog.getByText(`${mia.firstName} Adler and ${ben.firstName} Zander`)).toBeVisible()
  await expectToFit(page, 'dialog "Send invitations?"', dialog, question)
  await expectAccessible(page, 'dialog "Send invitations?"')
  await dialog.getByRole('button', { name: 'Send invitations' }).click()

  await expect(page.locator('[data-slot="alert"]', { hasText: '2 members invited.' })).toBeFocused()
  await expect(page.getByRole('region', { name: 'Shortlisted (1)' }).getByRole('listitem')).toHaveText([`${off.firstName} Grün taken off every gathering`])
  await expect(page.getByRole('button', { name: /^Send invitations/ })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Asked (2)' }).getByRole('link', { name: /^Noted/ })).toHaveText([`${mia.firstName} Adler`, `${ben.firstName} Zander`])
  for (const member of [mia, ben]) await linkInNewMail('project', member.mail, new Set())
  expect((await mailsTo(off.mail)).size, 'mails to a member who is taken off every gathering').toBe(0)
})
