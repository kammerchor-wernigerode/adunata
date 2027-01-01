/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Page } from '../support/fixtures.ts'
import { gathering, open, serve, totals } from './organizer-area.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

const row = {
  invitationId: 40,
  firstName: 'Clara',
  lastName: 'Schumann',
  status: 'pending',
  arrival: null,
  departure: null,
  beds: null,
  bedCount: null,
  comment: null,
  changedBy: null,
  changedAt: null,
  outsideSpan: false,
  linkActive: true,
  notified: true,
  active: true,
  remindable: true,
  notifiable: false,
  mail: 'sent',
}
const invitation = {
  firstName: 'Clara',
  gathering: { title: gathering.title, places: gathering.places, description: null, start: gathering.start, end: gathering.end, projectNames: [] },
  state: 'open',
  response: null,
  attendees: null,
  calendar: false,
  instanceTimeZone: 'Europe/Berlin',
}
const answers = {
  'gatherings/5': gathering,
  'gatherings/5/overview': { rows: [row], totals, sections: [], cancellationMails: 0, leftToInvite: 0 },
  invitation,
}
const lastState = 'The server did not answer. You see the last state.'

const chooseYes = (page: Page) => page.getByRole('radio', { name: 'Yes' }).click()

const cases = [
  { name: 'the page of a gathering', path: '/gatherings/5', shown: 'Clara Schumann', failing: ['gatherings/5'], count: 1 },
  { name: 'the responses of a gathering', path: '/gatherings/5', shown: 'Clara Schumann', failing: ['gatherings/5/overview'], count: 1 },
  { name: 'the response page', path: `/invitation#${'f'.repeat(64)}`, shown: 'Are you coming, Clara?', failing: ['invitation'], count: 2, fillIn: chooseYes },
]

for (const { name, path, shown, failing, count, fillIn } of cases) {
  test(`warning about the last state on ${name} passes axe at both widths and in both colour schemes`, async ({ page }) => {
    await page.clock.install()
    await serve(page)
    const failed = new Set<string>()
    for (const [api, json] of Object.entries(answers)) {
      await page.route(`**/api/${api}`, (route) => (failed.has(api) ? route.fulfill({ status: 500 }) : route.fulfill({ json })))
    }
    await open(page, path)
    await expect(page.getByText(shown).first()).toBeVisible()
    await fillIn?.(page)
    for (const api of failing) failed.add(api)
    await page.clock.fastForward('00:11')
    await page.evaluate(() => window.dispatchEvent(new Event('visibilitychange')))
    const warnings = page.locator('main [data-slot=alert]').filter({ hasText: lastState })
    await expect(warnings).toHaveCount(count)
    for (const width of [1280, 390]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        const at = `${width} px, ${colorScheme}`
        await page.setViewportSize({ width, height: 844 })
        await page.emulateMedia({ colorScheme })
        await untilSettled(page)
        await expect(warnings, at).toHaveCount(count)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map(({ id, nodes }) => `${id} at ${nodes.map((node) => node.target.join(' ')).join(', ')}`), at).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}, scrolls only vertically`).toBe(true)
      }
    }
  })
}
