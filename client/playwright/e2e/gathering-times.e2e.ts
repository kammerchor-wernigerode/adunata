import { AxeBuilder } from '@axe-core/playwright'
import { created, isoDay } from './data.ts'
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { session } from './session.ts'

const phone = { width: 390, height: 844 }

test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin', storageState: session })

async function violations(page: Page) {
  return (await new AxeBuilder({ page }).analyze()).violations.map(({ id, help }) => `${id}: ${help}`)
}

async function enlarge(page: Page) {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
}

function scrollsOnlyVertically(page: Page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)
}

async function boxOf(field: Locator) {
  const box = await field.boundingBox()
  if (!box) throw new Error('the field is not shown')
  return box
}

test.describe('on a desktop', () => {
  test('saves a gathering in two time zones and finds it again in the form', async ({ page }) => {
    await page.goto('/gatherings/new')
    await page.getByLabel('Title').fill('Journey north')
    await page.getByRole('combobox', { name: 'Places' }).fill('Helsinki')
    await page.getByLabel('Start (optional)', { exact: true }).fill('18:00')
    const [tick, start, end] = [page.getByRole('checkbox', { name: 'Start or end in another time zone' }), page.getByRole('button', { name: /^Time zone of the start/ }), page.getByRole('button', { name: /^Time zone of the end/ })]
    await tick.check()
    await end.click()
    const search = page.getByRole('combobox', { name: 'Search time zone' })
    await expect(search).toBeFocused()
    await expect(page.getByRole('option').first()).toContainText('Time zone of the instance')
    expect(await violations(page)).toEqual([])
    await search.fill('hel')
    await search.press('Enter')
    await expect(end).toBeFocused()
    await expect(end).toHaveText(/^Helsinki \(UTC\+[23]\)$/)
    await page.getByLabel('End (optional)', { exact: true }).fill('21:30')
    for (const label of ['First day', 'Last day']) {
      await page.getByLabel(label, { exact: true }).click()
      await page.getByRole('grid', { name: label }).getByRole('button', { name: /^Today/ }).click()
    }
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(page.getByText(/^18:00 \(Berlin time\) to\s21:30 \(Helsinki time\)$/)).toBeVisible()
    await page.getByRole('link', { name: 'Edit gathering' }).click()
    await expect(page.getByLabel('Start (optional)', { exact: true })).toHaveValue('18:00')
    await expect(page.getByLabel('End (optional)', { exact: true })).toHaveValue('21:30')
    await expect(tick).toBeChecked()
    await expect(start).toHaveText(/^Berlin/)
    await expect(end).toHaveText(/^Helsinki/)
  })

  test('refuses a time of which only the hours are typed', async ({ page }) => {
    await page.goto('/gatherings/new')
    await page.getByLabel('Start (optional)', { exact: true }).fill('18:00')
    const end = page.getByLabel('End (optional)', { exact: true })
    await end.click({ position: { x: 16, y: 20 } })
    await page.keyboard.type('09')
    expect(await end.evaluate((field: HTMLInputElement) => [field.value, field.validity.badInput])).toEqual(['', true])
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    await expect(end).toHaveAccessibleDescription(/^Enter the full time, such as 18:00\./)
    await end.click({ position: { x: 16, y: 20 } })
    await page.keyboard.press('Backspace')
    await expect(end).not.toHaveAccessibleDescription(/^Enter the full time/)
    await end.fill('')
    await page.getByLabel('Start (optional)', { exact: true }).fill('')
    await end.fill('21:00')
    await page.getByRole('button', { name: 'Save', exact: true }).click()
    const start = page.getByLabel('Start (optional)', { exact: true })
    await expect(start).toHaveAccessibleDescription(/^Enter the start too/)
    await start.click({ position: { x: 16, y: 20 } })
    await page.keyboard.type('09')
    await expect(start).toHaveAccessibleDescription(/^Enter the start too/)
  })
})

test.describe('on a phone', () => {
  test.use({ viewport: phone, hasTouch: true, isMobile: true })

  test('shows a message about a time as wide as the row of its day', async ({ page }) => {
    await page.goto('/gatherings/new')
    await page.getByLabel('Title').fill('Rehearsal')
    await page.getByRole('combobox', { name: 'Places' }).fill('Wernigerode')
    const [lastDay, end] = [page.getByLabel('Last day', { exact: true }), page.getByLabel('End (optional)', { exact: true })]
    await page.getByLabel('First day', { exact: true }).fill(isoDay(40))
    await lastDay.fill(isoDay(41))
    await page.getByLabel('Start (optional)', { exact: true }).fill('18:00')
    await page.getByRole('button', { name: 'Save', exact: true }).tap()
    await expect(end).toBeFocused()
    const [day, time, text] = [await boxOf(lastDay), await boxOf(end), await boxOf(page.getByText('Enter the end too, or clear the start.'))]
    expect(time.y).toBeCloseTo(day.y, 0)
    expect(text.y).toBeGreaterThan(day.y + day.height)
    expect(text.x).toBeLessThan(day.x + 40)
    const edge = (field: Locator) => field.evaluate((element) => getComputedStyle(element).borderTopWidth)
    expect([await edge(lastDay), await edge(end)]).toEqual(['1px', '2px'])
    expect(await violations(page)).toEqual([])
  })

  test('fits form and list of time zones into a narrow window with enlarged text', async ({ page }) => {
    await page.goto('/gatherings/new')
    const [firstDay, start, lastDay] = [page.getByLabel('First day', { exact: true }), page.getByLabel('Start (optional)', { exact: true }), page.getByLabel('Last day', { exact: true })]
    await start.fill('18:00')
    await page.getByRole('checkbox', { name: 'Start or end in another time zone' }).check()
    await enlarge(page)
    const [first, time, last] = [await boxOf(firstDay), await boxOf(start), await boxOf(lastDay)]
    expect(time.y).toBeGreaterThan(first.y + first.height)
    expect(last.y).toBeGreaterThan(time.y + time.height)
    expect(await scrollsOnlyVertically(page)).toBe(true)
    const zone = page.getByRole('button', { name: /^Time zone of the end/ })
    await zone.tap()
    await page.getByRole('combobox', { name: 'Search time zone' }).fill('hel')
    await page.getByRole('option').first().tap()
    await zone.evaluate((element) => element.scrollIntoView({ block: 'center' }))
    await zone.tap()
    const chosen = page.getByRole('option', { name: /^Helsinki/ })
    await expect(chosen).toBeInViewport({ ratio: 1 })
    const list = await boxOf(page.locator('[data-slot=popover-content]'))
    expect(list.y).toBeGreaterThanOrEqual(0)
    expect(list.y + list.height).toBeLessThanOrEqual(phone.height)
    await page.getByRole('combobox', { name: 'Search time zone' }).fill('north dakota')
    const entry = page.getByRole('option').first()
    await expect(entry).toBeVisible()
    const box = await boxOf(entry)
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(phone.width)
    expect(box.height).toBeGreaterThanOrEqual(44)
    expect(await entry.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true)
    expect(await scrollsOnlyVertically(page)).toBe(true)
    expect(await violations(page)).toEqual([])
  })

  test('keeps day and month together where the times of a long gathering break', async ({ page }) => {
    const zone = { timeZone: 'Europe/Berlin' }
    const { id } = await created<{ id: number }>(
      page.request.post('/api/gatherings', {
        data: { title: 'Concert tour', places: ['Wernigerode'], description: null, projectIds: [], start: { dateTime: '2099-07-05T18:00:00', ...zone }, end: { dateTime: '2099-07-18T14:00:00', ...zone } },
      }),
    )
    await page.goto(`/gatherings/${id}`)
    const times = page.getByText(/^Sun, July\s5,\s18:00 to Sat, July\s18,\s14:00$/)
    await expect(times).toBeVisible()
    expect(await scrollsOnlyVertically(page)).toBe(true)
    await enlarge(page)
    const lines = await times.evaluate((element) => {
      const range = document.createRange()
      const text = element.firstChild!
      const found: { top: number; text: string }[] = []
      for (let index = 0; index < text.textContent!.length; index += 1) {
        range.setStart(text, index)
        range.setEnd(text, index + 1)
        const top = Math.round(range.getBoundingClientRect().top)
        if (found.at(-1)?.top !== top) found.push({ top, text: '' })
        found.at(-1)!.text += range.toString()
      }
      return found.map((line) => line.text.trim())
    })
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.filter((line) => /^\d/.test(line))).toEqual([])
    expect(await scrollsOnlyVertically(page)).toBe(true)
  })
})
