/// <reference lib="dom" />
import { expect, test, type Locator } from './fixtures.ts'
import { session } from './session.ts'

test.use({ locale: 'en-US', storageState: session })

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
