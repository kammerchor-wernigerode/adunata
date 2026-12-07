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

test('long name of the ensemble wraps and keeps the language select beside it at 320 px', async ({ page }) => {
  await page.route('**/api/legal-links', (route) => route.fulfill({ json: { ensembleName: 'Project Ensemble for Early Music Elbaue' } }))
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto('/sign-in')
  const header = page.getByRole('banner')
  await expect(header).toContainText('Project Ensemble for Early Music Elbaue')
  await expect(header.getByLabel('Language')).toBeVisible()
  await expect(page).toHaveTitle(/ · Project Ensemble for Early Music Elbaue$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically').toBe(true)
  const overhang = await header.getByLabel('Language').evaluate((element) => {
    const content = element.closest('header > div')!
    return element.getBoundingClientRect().right - content.getBoundingClientRect().right
  })
  expect(overhang, 'select past the edge of the header').toBeLessThanOrEqual(0)
  const name = header.getByText('Project Ensemble for Early Music Elbaue')
  const lineHeight = await name.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight))
  expect((await name.boundingBox())!.height, 'name wraps').toBeGreaterThan(lineHeight)
  const nameBox = (await name.boundingBox())!
  const selectBox = (await header.getByLabel('Language').boundingBox())!
  expect(selectBox.x, 'select beside the name').toBeGreaterThanOrEqual(nameBox.x + nameBox.width)
  expect(selectBox.y, 'select on the row of the name').toBeLessThan(nameBox.y + nameBox.height)
})
