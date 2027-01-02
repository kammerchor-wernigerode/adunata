/// <reference lib="dom" />
import type { Gathering, LineUpMember, ListedProject } from '../../src/api/generated/model'
import { expect, type Locator, type Page } from './fixtures.ts'

const organizer = { id: 1, firstName: 'Ada', lastName: 'Lovelace', mail: 'organizer@example.org', language: 'en', active: true, organizer: true }
export const members = [
  organizer,
  ...Array.from({ length: 40 }, (_, index) => ({ ...organizer, id: 100 + index, lastName: `Member ${index}`, mail: `m${index}@example.org`, organizer: false, sectionId: 1 })),
]
const sections = [{ id: 1, name: 'Alto' }]
export const gathering = {
  id: 5,
  title: 'Rehearsal weekend',
  places: ['Drübeck Abbey'],
  placesProbable: false,
  daysProbable: false,
  start: { date: '2099-03-12' },
  end: { date: '2099-03-14' },
  cancelled: false,
  deadlinePassed: false,
  begun: false,
  ended: false,
  projectIds: [],
  projects: [],
} satisfies Gathering
export const totals = { accepted: 0, tentative: 0, declined: 0, pending: 0, bedsNeeded: 0, bedsOffered: 0, cars: 0, freeSeats: 0, rides: 0 }
export const project = { id: 7, name: 'Weihnachtsoratorium', description: null, firstDay: '2099-03-12', lastDay: '2099-03-14', gatheringCount: 1, past: false, activeLineUpCount: 41 } satisfies ListedProject
const keys = ['ensemble.name', 'contact.mail', 'legal.imprint-url', 'legal.privacy-url', 'localization.default-language', 'localization.time-zone', 'retention.comment-days', 'retention.response-days', 'http.public-url']
const values: Record<string, string> = { 'localization.default-language': 'en', 'localization.time-zone': 'Europe/Berlin' }
const settings = keys.map((key) => ({ key, value: values[key], source: 'default' }))
export const lineUp = members.map(({ id, firstName, lastName }) => ({
  memberId: id,
  firstName,
  lastName,
  sectionId: 1,
  active: true,
  counts: { accepted: 0, tentative: 0, declined: 0, pending: 1, notified: 1 },
  lapsingAcceptances: 0,
  notifiable: false,
  remindable: true,
  linkActive: true,
})) satisfies LineUpMember[]
const answers: Record<string, unknown> = {
  session: organizer,
  members,
  organizers: [1],
  sections,
  settings: { settings, mailPasswordSet: true },
  projects: [project],
  gatherings: { upcoming: [], past: [], projects: [] },
  'gatherings/5': gathering,
  'gatherings/5/counts': { accepted: 0, tentative: 0, declined: 0, pending: 0, notified: 0 },
  'gatherings/5/invitations': [],
  'gatherings/5/line-up': [],
  'gatherings/5/overview': { rows: [], totals, sections, cancellationMails: 0, leftToInvite: 0 },
  'projects/7': project,
  'projects/7/gatherings': { upcoming: [], pastAndCancelled: [] },
  'projects/7/asked': [],
  'projects/7/line-up': lineUp,
  'projects/7/shortlist': [],
}

export async function serve(page: Page): Promise<void> {
  for (const [path, json] of Object.entries(answers)) await page.route(`**/api/${path}`, (route) => (route.request().method() === 'GET' ? route.fulfill({ json }) : route.fallback()))
  await page.route('**/api/members/100', (route) => (route.request().method() === 'DELETE' ? route.fulfill({ status: 204 }) : route.fulfill({ json: members[1] })))
  for (const path of ['invitation', 'project']) await page.route(`**/api/${path}`, (route) => route.fulfill({ status: 404 }))
}

export async function open(page: Page, path: string): Promise<void> {
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('[data-slot=start-sign]')).toHaveCount(0)
  await page.evaluate(() => document.fonts.ready)
}

export async function reportSafeArea(page: Page, { side = 0, bottom = 0 }: { side?: number; bottom?: number }): Promise<void> {
  await page.evaluate(
    (insets) => {
      for (const [property, inset] of Object.entries(insets)) document.documentElement.style.setProperty(property, `${inset}px`)
    },
    { '--safe-left': side, '--safe-right': side, '--safe-bottom': bottom },
  )
}

export async function boxOf(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('The element is not visible')
  return { left: box.x, top: box.y, width: box.width, right: box.x + box.width, bottom: box.y + box.height }
}

export async function roomOfScrollBar(page: Page): Promise<number> {
  return page.evaluate(() => window.innerWidth - document.body.getBoundingClientRect().width)
}

export function near(value: number, expected: number, what: string) {
  expect(Math.abs(value - expected), `${what}: ${value} beside ${expected}`).toBeLessThanOrEqual(1)
}
