/// <reference lib="dom" />
import { created, isoDay } from './data.ts'
import { expectFill, pageColour } from './fill.ts'
import { expect, test, type Locator, type Page } from './fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

const sizes = [
  [320, '100%'],
  [390, '200%'],
] as const

/** The background of a check box and the colour of its check mark, or null without a check mark. */
function look(box: Locator) {
  return box.evaluate(async (element) => {
    await Promise.all(element.getAnimations({ subtree: true }).map((animation) => animation.finished))
    const mark = element.querySelector('svg')
    return { background: getComputedStyle(element).backgroundColor, mark: mark ? getComputedStyle(mark).color : null }
  })
}

test('form of a member during the withdraw period keeps "Active" checked and the number with the last word', async ({ page }) => {
  const answer = await page.request.post('/api/members', { data: { firstName: 'Withdraw', lastName: 'Period', mail: 'withdraw-period@example.org', language: 'en' } })
  expect(answer.ok()).toBe(true)
  const { id } = (await answer.json()) as { id: number }
  await page.goto(`/members/${id}`)
  const active = page.getByRole('checkbox', { name: 'Active' })
  await expect(active).toBeChecked()
  const before: Record<string, Awaited<ReturnType<typeof look>>> = {}
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    before[colorScheme] = await look(active)
  }

  await page.getByRole('button', { name: 'Delete member' }).click()
  await page.getByRole('button', { name: 'Pause the time' }).click()
  await expect(active).toBeDisabled()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    expect(await look(active), `"Active" during the period in ${colorScheme} mode`).toEqual(before[colorScheme])
  }
  await page.emulateMedia({ colorScheme: 'light', forcedColors: 'active' })
  const forced = await look(active)
  expect(forced.mark, 'check mark of "Active" in forced colours').not.toBeNull()
  expect(forced.mark, 'check mark of "Active" stands out in forced colours').not.toBe(forced.background)
  await page.emulateMedia({ forcedColors: 'none' })

  await page.setViewportSize({ width: 390, height: 844 })
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%'
  })
  await page.evaluate(() => document.fonts.ready)
  const lines = await page.getByRole('button', { name: 'Withdraw deletion' }).evaluate((button) => {
    const number = button.querySelector('[aria-hidden="true"]')!
    const word = document.createRange()
    const text = number.parentElement!.firstChild!
    word.setStart(text, 0)
    word.setEnd(text, 'deletion'.length)
    const label = number.parentElement!.parentElement!
    const wordBox = word.getBoundingClientRect()
    const numberBox = number.getBoundingClientRect()
    return {
      wraps: new Set([...label.getClientRects()].map((rect) => Math.round(rect.top))).size > 1 || label.getBoundingClientRect().height > numberBox.height * 1.5,
      word: word.toString(),
      sameLine: Math.abs(wordBox.top - numberBox.top) < 2,
      after: numberBox.left >= wordBox.right,
    }
  })
  expect(lines, 'number with the last word of the wrapped label at 390 px with text at 200 %').toEqual({ wraps: true, word: 'deletion', sameLine: true, after: true })
  await page.getByRole('button', { name: 'Withdraw deletion' }).click()
  await expect(page.getByText('Withdraw Period stays.')).toBeVisible()
})

async function bandAndFitOfGathering(page: Page, width: number, fontSize: string) {
  await page.setViewportSize({ width, height: 844 })
  await page.evaluate((size) => {
    document.documentElement.style.fontSize = size
  }, fontSize)
  await page.evaluate(() => document.fonts.ready)
  return page.getByRole('region', { name: 'Delete gathering' }).evaluate((deletion) => {
    const above = deletion.previousElementSibling!.lastElementChild!.getBoundingClientRect()
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize)
    return { fits: document.documentElement.scrollWidth <= document.documentElement.clientWidth, band: (deletion.getBoundingClientRect().top - above.bottom) / rem }
  })
}

test('page of a gathering with a title of 100 characters keeps the band above "Delete gathering" and wraps the title while it is deleted', async ({ page }) => {
  const title = 'T'.repeat(100)
  const day = isoDay(20)
  const answer = await page.request.post('/api/gatherings', { data: { title, places: ['Wernigerode'], firstDay: day, lastDay: day, projectIds: [] } })
  expect(answer.ok()).toBe(true)
  const { id } = (await answer.json()) as { id: number }
  await page.goto(`/gatherings/${id}`)
  await expect(page.getByRole('button', { name: 'Delete gathering' })).toBeVisible()
  for (const [width, fontSize] of sizes) {
    expect((await bandAndFitOfGathering(page, width, fontSize)).band, `band at ${width} px with text at ${fontSize}`).toBeCloseTo(0.5, 2)
  }
  expect((await bandAndFitOfGathering(page, 1280, '100%')).band, 'gap at 1280 px').toBeCloseTo(1, 2)

  await page.getByRole('button', { name: 'Delete gathering' }).click()
  await page.getByRole('button', { name: 'Pause the time' }).click()
  await expect(page.getByText(new RegExp(`^${title} `))).toBeVisible()
  for (const [width, fontSize] of sizes) {
    expect((await bandAndFitOfGathering(page, width, fontSize)).fits, `warning at ${width} px with text at ${fontSize}`).toBe(true)
  }
  await page.getByRole('button', { name: 'Withdraw deletion' }).click()
  await expect(page.getByText(`${title} stays.`)).toBeVisible()
  for (const [width, fontSize] of sizes) {
    expect((await bandAndFitOfGathering(page, width, fontSize)).fits, `withdrawn message at ${width} px with text at ${fontSize}`).toBe(true)
  }
})

test('trigger "More filters" of a gathering keeps the page colour while its deletion can be withdrawn', async ({ page }) => {
  const gathering = await created<{ id: number }>(
    page.request.post('/api/gatherings', { data: { title: 'Pausenprobe', places: ['Wernigerode'], firstDay: isoDay(35), lastDay: isoDay(35), projectIds: [] } }),
  )
  const member = await created<{ id: number }>(
    page.request.post('/api/members', { data: { firstName: 'Paused', lastName: 'Trigger', mail: 'paused-trigger@example.org', language: 'en' } }),
  )
  await created(page.request.post(`/api/gatherings/${gathering.id}/invitations`, { data: { memberIds: [member.id] } }))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(`/gatherings/${gathering.id}`)
  const moreFilters = page.getByRole('button', { name: /^More filters/ })
  await expect(moreFilters).toBeEnabled()

  await page.getByRole('button', { name: 'Delete gathering' }).click()
  await page.getByRole('button', { name: 'Pause the time' }).click()
  await expect(moreFilters).toBeDisabled()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expectFill(moreFilters, await pageColour(page), `disabled trigger "More filters" in ${colorScheme} mode`)
  }
  await page.getByRole('button', { name: 'Withdraw deletion' }).click()
  await expect(page.getByText('Pausenprobe stays.')).toBeVisible()
})
