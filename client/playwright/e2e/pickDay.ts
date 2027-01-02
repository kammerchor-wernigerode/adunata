import { expect, type Page } from '../support/fixtures.ts'

export async function pickDay(page: Page, label: string, day: string): Promise<void> {
  await page.getByRole('button', { name: new RegExp(`^${label} (Choose a day|\\w{3}, )`) }).click()
  const grid = page.locator(`[role="grid"][aria-label="${label}"]`)
  await expect(grid).toBeVisible()
  const button = grid.locator(`[data-day="${day}"]:not([data-outside]) button`)
  const nextMonth = page.locator('[data-slot="popover-content"]', { has: grid }).getByRole('button', { name: 'Go to the Next Month' })
  for (let month = 0; month < 3 && !(await button.isVisible()); month++) {
    await nextMonth.click()
  }
  await button.click()
  await expect(grid).toBeHidden()
}
