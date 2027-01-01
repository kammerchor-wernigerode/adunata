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
          const wide = document.body.getBoundingClientRect().width >= from * parseFloat(getComputedStyle(root).fontSize)
          const otherForm = wide ? 'header [aria-haspopup="dialog"]' : '[data-slot=sidebar]'
          return document.querySelector(otherForm) === null
        }, sidebarFromRem),
      'form of the page after a change of its width or its text size',
    )
    .toBe(true)
}

export async function untilPressOutsideCloses(page: Page): Promise<void> {
  await page.evaluate(() => new Promise((radixListensFromNextTask) => setTimeout(radixListensFromNextTask)))
}
