/// <reference lib="dom" />
import { randomBytes } from 'node:crypto'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { linkInNewMail, mailsTo } from './mailpit.ts'
import { type Member, namedMembers } from './members.ts'
import { expectAccessible, expectToFit } from './pageChecks.ts'
import { session } from './session.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US', storageState: session })

async function openQuestion(page: Page, projectName: string, members: Member[]): Promise<Locator> {
  const project = await created<{ id: number }>(page.request.post('/api/projects', { data: { name: projectName } }))
  const day = isoDay(10)
  await created(page.request.post('/api/gatherings', { data: { title: 'Probe', places: ['Wernigerode'], start: { date: day }, end: { date: day }, projectIds: [project.id] } }))
  await created(page.request.post(`/api/projects/${project.id}/invitations`, { data: { memberIds: members.map((member) => member.id) } }))
  await page.goto(`/projects/${project.id}`)
  await page.getByRole('button', { name: 'Invite again' }).click()
  const dialog = page.getByRole('dialog', { name: 'Invite asked members again?' })
  await expect(dialog.getByRole('checkbox')).toHaveCount(members.length)
  return dialog
}

async function expectButtonsInView(dialog: Locator, when: string): Promise<void> {
  for (const name of ['Back', 'Invite again']) {
    await expect(dialog.getByRole('button', { name }), `button "${name}" ${when}`).toBeInViewport({ ratio: 1 })
  }
}

test('buttons of the question stay in view and the focused checkbox shows whole with 60 asked members', async ({ page }) => {
  test.slow()
  const members = await namedMembers(page, ['L'.repeat(100), ...Array.from({ length: 59 }, (_, index) => `Zander ${index}`)])
  const dialog = await openQuestion(page, randomBytes(6).toString('hex').padEnd(100, 'P'), members)
  const last = dialog.getByRole('checkbox').last()

  for (const [width, height] of [
    [1280, 800],
    [390, 844],
  ] as const) {
    const at = `at ${width} × ${height} px`
    await page.setViewportSize({ width, height })
    await untilSettled(page)
    await dialog.getByRole('checkbox').first().focus()
    await expectButtonsInView(dialog, `before scrolling ${at}`)
    await expect(last).not.toBeInViewport()
    for (let step = 1; step < members.length; step += 1) await page.keyboard.press('Tab')
    await expect(last).toBeFocused()
    const room = await last.evaluate((element) => {
      const { outlineWidth, outlineOffset } = getComputedStyle(element)
      const mark = Number.parseFloat(outlineWidth) + Number.parseFloat(outlineOffset)
      const box = element.getBoundingClientRect()
      const list = element.closest('ul')!.getBoundingClientRect()
      return { mark, least: Math.min(box.left - list.left, list.right - box.right, box.top - list.top, list.bottom - box.bottom) }
    })
    expect(room.mark, `width of the focus mark ${at}`).toBeGreaterThan(0)
    expect(room.least, `room around the last checkbox ${at}`).toBeGreaterThanOrEqual(room.mark)
    await expectButtonsInView(dialog, `after scrolling ${at}`)
  }

  await expectToFit(page, 'dialog "Invite asked members again?"', dialog, dialog.getByRole('list'), dialog.getByText('L'.repeat(100)), dialog.getByText('P'.repeat(80)))
  await expectAccessible(page, 'dialog "Invite asked members again?"')
})

test('organizer invites two of three asked members again', async ({ page }) => {
  const members = (await namedMembers(page, ['Adler', 'Grün', 'Zander'])) as [Member, Member, Member]
  const [mia, left, ben] = members
  const projectName = `Vorhaben ${randomBytes(6).toString('hex')}`
  const dialog = await openQuestion(page, projectName, members)
  for (const member of [mia, ben]) await linkInNewMail('project', member.mail, new Set())
  const linkOfLeft = await linkInNewMail('project', left.mail, new Set())
  const before = new Map(await Promise.all(members.map(async (member) => [member.id, await mailsTo(member.mail)] as const)))

  await dialog.getByRole('checkbox', { name: new RegExp(left.firstName) }).click()
  await dialog.getByRole('button', { name: 'Invite again' }).click()
  await expect(page.locator('[data-slot="alert"]', { hasText: '2 members invited.' })).toBeFocused()

  for (const member of [mia, ben]) {
    await linkInNewMail('project', member.mail, before.get(member.id)!)
    expect((await mailsTo(member.mail)).size, `mails to ${member.lastName}`).toBe(2)
  }
  expect((await mailsTo(left.mail)).size, 'mails to the member without a tick').toBe(1)
  await page.goto(linkOfLeft)
  await expect(page.getByRole('heading', { level: 1, name: projectName })).toBeVisible()
})
