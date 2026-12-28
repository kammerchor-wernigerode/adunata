/// <reference lib="dom" />
import { expect, type Page } from './fixtures.ts'

const sidebarFromRem = 62

export async function untilSettled(page: Page): Promise<void> {
  await page.evaluate(() => document.fonts.ready)
  await expect
    .poll(
      () =>
        page.evaluate((from) => {
          const root = document.documentElement
          const wide = root.clientWidth >= from * parseFloat(getComputedStyle(root).fontSize)
          const otherForm = wide ? 'header [aria-haspopup="dialog"]' : '[data-slot=sidebar]'
          return { formOfTheWidth: !document.querySelector(otherForm), scrollsOnlyVertically: root.scrollWidth <= root.clientWidth }
        }, sidebarFromRem),
      'page after a change of its width or its text size',
    )
    .toEqual({ formOfTheWidth: true, scrollsOnlyVertically: true })
}
