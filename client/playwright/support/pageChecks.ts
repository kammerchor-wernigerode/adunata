/// <reference lib="dom" />
import { AxeBuilder } from '@axe-core/playwright'
import { expect, type Locator, type Page } from './fixtures.ts'
import { untilSettled } from './settled.ts'

export async function resize(page: Page, width: number, textSize: string): Promise<void> {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, textSize)
  await untilSettled(page)
}

export async function expectToFit(page: Page, name: string, ...parts: Locator[]): Promise<void> {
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

export async function expectAccessible(page: Page, name: string): Promise<void> {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await untilSettled(page)
    const { violations } = await new AxeBuilder({ page }).analyze()
    expect(violations.map((violation) => violation.id), `${name} in ${colorScheme} mode`).toEqual([])
  }
  await page.emulateMedia({ colorScheme: 'light' })
}
