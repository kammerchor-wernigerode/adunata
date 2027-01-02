/// <reference lib="dom" />
import { randomInt } from 'node:crypto'
import { created, isoDay } from './data.ts'
import { expect, type Locator, type Page } from '../support/fixtures.ts'
import type { Member } from './members.ts'
import { untilSettled } from '../support/settled.ts'

export async function openQuestion(page: Page, projectName: string, members: Member[]): Promise<Locator> {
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

export async function expectButtonsInView(dialog: Locator, when: string): Promise<void> {
  for (const name of ['Back', 'Invite again']) {
    await expect(dialog.getByRole('button', { name }), `button "${name}" ${when}`).toBeInViewport({ ratio: 1 })
  }
}

export function hiddenHeight(element: Locator): Promise<number> {
  return element.evaluate(({ scrollHeight, clientHeight }) => scrollHeight - clientHeight)
}

export function nameWithFixedWidth(words: string, digits: number): string {
  return `${words} ${randomInt(10 ** digits).toString().padStart(digits, '0')}`
}

export async function setRoomOfList(page: Page, dialog: Locator, room: number): Promise<void> {
  const list = dialog.getByRole('list')
  await untilSettled(page)
  expect(await hiddenHeight(list), 'height that the list hides while its room is measured').toBeGreaterThan(0)
  const surplus = await list.evaluate((element, wanted) => element.clientHeight - wanted, room)
  const { width, height } = page.viewportSize()!
  await page.setViewportSize({ width, height: height - surplus })
}

export async function untilSizesAreHandled(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))))
}
