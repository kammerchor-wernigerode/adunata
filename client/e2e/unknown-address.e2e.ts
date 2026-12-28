/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from './fixtures.ts'
import { boxOf, near, open, serve } from './organizer-area.ts'
import { untilSettled } from './settled.ts'

test.use({ locale: 'en-US' })

for (const session of ['with', 'without'] as const) {
  test(`page for an unknown address ${session} a session keeps its layout and passes axe at both widths and in both colour schemes`, async ({ page }) => {
    await serve(page)
    if (session === 'without') await page.route('**/api/session', (route) => route.fulfill({ status: 401 }))
    for (const width of [1280, 390]) {
      for (const colorScheme of ['light', 'dark'] as const) {
        const at = `${width} px, ${colorScheme}`
        await page.setViewportSize({ width, height: 844 })
        await page.emulateMedia({ colorScheme })
        await open(page, '/no/such/page')
        await untilSettled(page)
        const heading = page.getByRole('heading', { level: 1, name: 'This page does not exist' })
        await expect(heading, at).toBeFocused()
        const section = page.locator('main [data-slot=section]')
        await expect(section, at).toHaveCount(1)
        const [title, card] = [await boxOf(heading), await boxOf(section)]
        if (session === 'with') {
          expect(title.bottom, `${at}, heading above the section`).toBeLessThanOrEqual(card.top)
          if (width === 1280) {
            near(card.left, title.left, `${at}, left edge`)
            near(card.width, 34 * 16, `${at}, width`)
          }
        } else {
          expect(title.top, `${at}, heading inside the section`).toBeGreaterThan(card.top)
          const room = await page.evaluate(() => document.body.getBoundingClientRect().width)
          near(card.left + card.width / 2, room / 2, `${at}, middle`)
        }
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map(({ id, nodes }) => `${id} at ${nodes.map((node) => node.target.join(' ')).join(', ')}`), at).toEqual([])
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}, scrolls only vertically`).toBe(true)
      }
    }
  })
}
