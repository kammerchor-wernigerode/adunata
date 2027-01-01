/// <reference lib="dom" />
import { expect, test } from '../support/fixtures.ts'

test.use({ locale: 'en-US' })

test('headings, strong text and cards take the weights and corners of the rules', async ({ page }) => {
  await page.goto('/')
  const heading = page.getByRole('heading', { level: 1 })
  await expect(heading).toBeVisible()
  expect(await heading.evaluate((element) => getComputedStyle(element).fontWeight)).toBe('650')

  const probe = await page.evaluate(() => {
    const strong = document.createElement('strong')
    const card = document.createElement('div')
    card.className = 'rounded-xl'
    document.body.append(strong, card)
    const result = { strong: getComputedStyle(strong).fontWeight, corner: getComputedStyle(card).borderTopLeftRadius }
    strong.remove()
    card.remove()
    return result
  })
  expect(probe).toEqual({ strong: '600', corner: '12px' })
})
