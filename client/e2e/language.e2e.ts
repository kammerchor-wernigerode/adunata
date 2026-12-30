import { AxeBuilder } from '@axe-core/playwright'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US' })

test('switches the language and stays accessible', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByLabel('Language')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')

  await page.getByLabel('Language').click()
  await page.getByRole('option', { name: 'Deutsch' }).click()
  await expect(page.getByLabel('Sprache')).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('lang', 'de')

  await page.reload()
  await expect(page.getByLabel('Sprache')).toBeVisible()

  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([])
})

for (const [place, path, signedIn] of [
  ['the sign-in page', '/sign-in', false],
  ['the organizer area', '/gatherings', true],
] as const) {
  test.describe(`language whose texts do not load on ${place}`, () => {
    if (signedIn) test.use({ storageState: session })

    for (const width of [1280, 320]) {
      test(`leaves the page in its language and names the failure at ${width} px`, async ({ page }) => {
        await page.clock.install()
        await page.route('**/api/catalogs/de', (route) => route.fulfill({ status: 503 }))
        await page.setViewportSize({ width, height: 844 })
        await page.goto(path)
        if (signedIn) {
          if (width === 320) await page.getByRole('button', { name: 'Menu' }).click()
          await page.getByRole('button', { name: /^Account of/ }).click()
          await page.getByRole('menuitemradio', { name: 'Deutsch' }).click()
        } else {
          await page.getByLabel('Language').click()
          await page.getByRole('option', { name: 'Deutsch' }).click()
        }
        const failure = page.getByRole('alert').filter({ hasText: 'Adunata did not answer. Try again in a moment.' })
        await expect(async () => {
          await page.clock.runFor(4000)
          await expect(failure).toBeInViewport({ ratio: 1, timeout: 100 })
        }).toPass()
        await expect(page.locator('html')).toHaveAttribute('lang', 'en')
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically').toBe(true)
        const { violations } = await new AxeBuilder({ page }).analyze()
        expect(violations.map(({ id, help }) => `${id}: ${help}`)).toEqual([])
      })
    }
  })
}

for (const button of ['Neu laden', 'Reload']) {
  test(`"${button}" loads the client again after its texts did not load`, async ({ page }) => {
    await page.clock.install()
    let failing = true
    await page.route('**/api/catalogs/*', (route) => (failing ? route.fulfill({ status: 503 }) : route.fallback()))
    await page.goto('/sign-in')
    const reload = page.getByRole('button', { name: button, exact: true })
    await expect(async () => {
      await page.clock.runFor(4000)
      await expect(reload).toBeVisible({ timeout: 100 })
    }).toPass()
    failing = false
    await reload.click()
    await expect(page.getByLabel('Language')).toBeVisible()
  })
}

for (const touch of [false, true]) {
  test.describe(touch ? 'on a phone' : 'on a computer', () => {
    test.use({ hasTouch: touch, isMobile: touch })

    for (const { locale, label, name } of [
      { locale: 'de', label: 'Sprache', name: 'Deutsch' },
      { locale: 'en', label: 'Language', name: 'English' },
    ]) {
      test(`language select of the sign-in page keeps ${name} whole at 390 px and 200 %`, async ({ page }) => {
        await page.addInitScript((chosen) => localStorage.setItem('adunata.locale', chosen), locale)
        await page.setViewportSize({ width: 390, height: 844 })
        await page.goto('/sign-in')
        const select = page.getByLabel(label)
        if (touch) await expect(select).toHaveValue(locale)
        else await expect(select).toHaveText(name)
        await page.evaluate(() => {
          document.documentElement.style.fontSize = '200%'
        })
        await page.evaluate(() => document.fonts.ready)
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically').toBe(true)
        const room = await select.evaluate((element, text) => {
          const value = element.querySelector('[data-slot="select-value"]')
          if (value) return value.clientWidth - value.scrollWidth
          const style = getComputedStyle(element)
          const context = document.createElement('canvas').getContext('2d')!
          context.font = style.font
          return element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) - context.measureText(text).width
        }, name)
        expect(room, `room left for ${name} in the select`).toBeGreaterThanOrEqual(0)
        const overhang = await select.evaluate((element) => {
          const content = element.closest('header > div')!
          const edge = content.getBoundingClientRect().right - parseFloat(getComputedStyle(content).paddingRight)
          return element.getBoundingClientRect().right - edge
        })
        expect(overhang, `${name} select past the content edge of the header`).toBeLessThanOrEqual(0)
      })
    }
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

async function openWithoutEnsembleName(page: Page, path: string, locale: string, width: number): Promise<Locator> {
  await page.addInitScript((chosen) => localStorage.setItem('adunata.locale', chosen), locale)
  await page.route('**/api/legal-links', (route) => route.fulfill({ json: {} }))
  await page.setViewportSize({ width, height: 800 })
  await page.goto(path)
  return page.getByRole('banner')
}

async function expectProductNameOnOneLine(page: Page, name: Locator) {
  await expect(name).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  const lineHeight = await name.evaluate((element) => parseFloat(getComputedStyle(element).lineHeight))
  expect((await name.boundingBox())!.height, 'height of the product name').toBeLessThan(1.5 * lineHeight)
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'page scrolls only vertically').toBe(true)
}

test.describe('native select beside a scroll bar that takes room', () => {
  test.use({ hasTouch: true })

  for (const { locale, label } of [
    { locale: 'en', label: 'Language' },
    { locale: 'de', label: 'Sprache' },
  ]) {
    for (const width of [320, 360]) {
      test(`product name stays whole beside the language select at ${width} px in ${locale}`, async ({ page }) => {
        const header = await openWithoutEnsembleName(page, '/sign-in', locale, width)
        const select = header.getByLabel(label)
        await expect(select).toHaveValue(locale)
        const name = header.getByText('Adunata')
        await expectProductNameOnOneLine(page, name)
        const nameBox = (await name.boundingBox())!
        const selectBox = (await select.boundingBox())!
        expect(selectBox.x, 'select beside the name').toBeGreaterThanOrEqual(nameBox.x + nameBox.width)
        expect(selectBox.y, 'select on the row of the name').toBeLessThan(nameBox.y + nameBox.height)
      })
    }
  }
})

test('product name stays whole at 320 px in letters wider than those of the client', async ({ page }) => {
  const header = await openWithoutEnsembleName(page, '/sign-in', 'en', 320)
  const name = header.getByText('Adunata')
  await name.evaluate((element) => (element.style.letterSpacing = '0.25em'))
  await expectProductNameOnOneLine(page, name)
  await expect(header.getByLabel('Language')).toBeInViewport({ ratio: 1 })
})

test.describe('on a phone with a session', () => {
  test.use({ hasTouch: true, isMobile: true, storageState: session })

  test('product name stays whole with the link to the gatherings at 412 px in de', async ({ page }) => {
    const header = await openWithoutEnsembleName(page, '/invitation#unknown', 'de', 412)
    await expect(header.getByRole('link', { name: 'Zu den Treffen' })).toBeVisible()
    await expect(header.getByLabel('Sprache')).toHaveValue('de')
    await expectProductNameOnOneLine(page, header.getByText('Adunata'))
  })
})
