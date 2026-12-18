/// <reference lib="dom" />
import { expect, type Locator, type Page } from './fixtures.ts'

export async function pageColour(page: Page): Promise<string> {
  return page.evaluate(() => getComputedStyle(document.body).backgroundColor)
}

export async function tokenColour(page: Page, token: string): Promise<string> {
  return page.evaluate((property) => {
    const probe = document.createElement('div')
    probe.style.backgroundColor = `var(${property})`
    document.body.append(probe)
    const colour = getComputedStyle(probe).backgroundColor
    probe.remove()
    return colour
  }, token)
}

export async function expectFill(controls: Locator, colour: string, what: string): Promise<void> {
  await expect(controls.first(), `first of ${what}`).toBeVisible()
  const count = await controls.count()
  expect(count, `number of ${what}`).toBeGreaterThan(0)
  for (let index = 0; index < count; index++) {
    await expect(controls.nth(index), `${what} ${index + 1}`).toHaveCSS('background-color', colour)
  }
}

export const unchosenChips = '[role="radio"][aria-checked="false"], [aria-pressed="false"]'
export const chosenChips = '[role="radio"][aria-checked="true"], [aria-pressed="true"]'
