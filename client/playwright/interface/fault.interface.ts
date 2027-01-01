/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '../support/fixtures.ts'
import { open, serve } from './organizer-area.ts'
import { untilSettled } from '../support/settled.ts'

test.use({ locale: 'en-US' })

test('page about a fault passes axe at both widths and in both colour schemes and loads the document again', async ({ page }) => {
  await serve(page)
  await page.route('**/api/gatherings', (route) => route.fulfill({ json: {} }))
  await open(page, '/gatherings')
  const heading = page.getByRole('heading', { level: 1, name: 'This page cannot be shown' })
  await expect(heading).toBeVisible()
  for (const width of [1280, 390]) {
    for (const colorScheme of ['light', 'dark'] as const) {
      const at = `${width} px, ${colorScheme}`
      await page.setViewportSize({ width, height: 844 })
      await page.emulateMedia({ colorScheme })
      await untilSettled(page)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map(({ id, nodes }) => `${id} at ${nodes.map((node) => node.target.join(' ')).join(', ')}`), at).toEqual([])
    }
  }
  const address = page.url()
  const loaded = page.waitForEvent('load')
  await page.getByRole('button', { name: 'Reload page' }).click()
  await loaded
  await expect(heading).toBeVisible()
  expect(page.url()).toBe(address)
})
