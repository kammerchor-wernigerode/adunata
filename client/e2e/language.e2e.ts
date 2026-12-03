import { AxeBuilder } from '@axe-core/playwright'
import { expect, test } from '@playwright/test'

test.use({ locale: 'en-US' })

test('switches the language and stays accessible', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text())
  })
  await page.goto('/')
  await expect(page.getByLabel('Language')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.getByLabel('Language').selectOption('de')
  await expect(page.getByLabel('Sprache')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')

  await page.reload()
  await expect(page.getByLabel('Sprache')).toBeVisible()

  expect(violations).toEqual([])

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([])
})

for (const { locale, label, name } of [
  { locale: 'de', label: 'Sprache', name: 'Deutsch' },
  { locale: 'en', label: 'Language', name: 'English' },
]) {
  test(`language select of the sign-in page keeps ${name} whole at 390 px and 200 %`, async ({ page }) => {
    await page.addInitScript((chosen) => localStorage.setItem('adunata.locale', chosen), locale)
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/sign-in')
    const select = page.getByLabel(label)
    await expect(select).toHaveValue(locale)
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%'
    })
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically').toBe(true)
    const room = await select.evaluate((element: HTMLSelectElement) => {
      const style = getComputedStyle(element)
      const context = document.createElement('canvas').getContext('2d')!
      context.font = style.font
      const text = context.measureText(element.selectedOptions[0]!.text).width
      return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - text
    })
    expect(room, `room left for ${name} in the select`).toBeGreaterThanOrEqual(0)
    const overhang = await select.evaluate((element) => {
      const content = element.closest('header > div')!
      const edge = content.getBoundingClientRect().right - parseFloat(getComputedStyle(content).paddingRight)
      return element.getBoundingClientRect().right - edge
    })
    expect(overhang, `${name} select past the content edge of the header`).toBeLessThanOrEqual(0)
  })
}
