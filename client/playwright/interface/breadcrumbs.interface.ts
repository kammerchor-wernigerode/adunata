/// <reference lib="dom" />
import { expect, test, type Locator, type Page } from '../support/fixtures.ts'
import { boxOf, gathering, open, serve } from './organizer-area.ts'

test.use({ locale: 'en-US' })

const trailOf = (page: Page) => page.getByRole('navigation', { name: 'Parent pages' })
const stepsOf = (page: Page) => trailOf(page).getByRole('listitem')

test.describe('scroll bar without room', () => {
  test.use({ isMobile: true })

  test('width of the page decides between all steps and the link to the level above', async ({ page }) => {
    await serve(page)
    await page.setViewportSize({ width: 544, height: 844 })
    await open(page, '/gatherings/5/edit')
    expect(await page.evaluate(() => document.body.getBoundingClientRect().width), 'scroll bar takes no room').toBe(544)
    const arrow = trailOf(page).locator('a svg').last()
    await expect(stepsOf(page)).toHaveText(['Gatherings', 'Rehearsal weekend', 'Edit'])
    await expect(arrow).toBeHidden()
    for (const width of [543, 390]) {
      await page.setViewportSize({ width, height: 844 })
      await expect(stepsOf(page), `${width} px`).toHaveText(['Rehearsal weekend'])
      await expect(trailOf(page).getByText('Gatherings')).toBeHidden()
      await expect(trailOf(page).getByText('Edit', { exact: true })).toBeHidden()
      await expect(arrow).toBeVisible()
      const link = trailOf(page).getByRole('link')
      await expect(link).toHaveAttribute('href', '/gatherings/5')
      const { top, bottom } = await boxOf(link)
      expect(bottom - top).toBeGreaterThanOrEqual(44)
    }
  })
})

test('links and the step of the page itself differ in both colour schemes and no sign is read between them', async ({ page }) => {
  await serve(page)
  await page.setViewportSize({ width: 1280, height: 844 })
  const colours: string[] = []
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await open(page, '/gatherings/5/edit')
    const token = (name: string) =>
      page.evaluate((variable) => {
        const probe = document.createElement('span')
        probe.style.color = `var(${variable})`
        document.body.append(probe)
        const { color } = getComputedStyle(probe)
        probe.remove()
        return color
      }, name)
    const lookOf = (step: Locator) =>
      step.evaluate((element) => {
        const { color, fontSize, fontWeight, textDecorationLine } = getComputedStyle(element)
        return { color, fontSize, fontWeight, textDecorationLine }
      })
    const text = await token('--foreground')
    for (const name of ['Gatherings', 'Rehearsal weekend']) {
      expect(await lookOf(trailOf(page).getByRole('link', { name })), `${name}, ${colorScheme}`).toEqual({ color: text, fontSize: '14px', fontWeight: '500', textDecorationLine: 'underline' })
    }
    expect(await lookOf(stepsOf(page).last()), colorScheme).toMatchObject({ color: await token('--muted-foreground'), fontSize: '14px', textDecorationLine: 'none' })
    colours.push(text)
  }
  expect(new Set(colours).size, 'the schemes differ').toBe(2)
  await expect(trailOf(page).locator('[aria-current]')).toHaveCount(0)
  await expect(trailOf(page)).toMatchAriaSnapshot(`
    - navigation "Parent pages":
      - list:
        - /children: equal
        - listitem:
          - link "Gatherings"
        - listitem:
          - link "Rehearsal weekend"
        - listitem: Edit
  `)
})

test('long title without spaces wraps above the main heading and is never cut', async ({ page }) => {
  await serve(page)
  const title = 'W'.repeat(100)
  await page.route('**/api/gatherings/5', (route) => route.fulfill({ json: { ...gathering, title } }))
  for (const [width, text] of [
    [1280, '100%'],
    [390, '100%'],
    [390, '200%'],
  ] as const) {
    const at = `${width} px with text at ${text}`
    await page.setViewportSize({ width, height: 844 })
    await open(page, '/gatherings/5/edit')
    await page.evaluate((fontSize) => {
      document.documentElement.style.fontSize = fontSize
    }, text)
    const link = trailOf(page).getByRole('link', { name: title })
    await expect(link, at).toBeVisible()
    const [name, trail, heading] = [await boxOf(link), await boxOf(trailOf(page)), await boxOf(page.getByRole('heading', { level: 1 }))]
    expect(name.right, at).toBeLessThanOrEqual(width)
    expect(name.bottom, at).toBeLessThanOrEqual(heading.top)
    expect(trail.bottom, at).toBeLessThanOrEqual(heading.top)
    expect(await link.evaluate((element) => getComputedStyle(element).display === 'inline' || element.scrollWidth <= element.clientWidth), `${at}, uncut`).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), `${at}, scrolls only vertically`).toBe(true)
  }
})
