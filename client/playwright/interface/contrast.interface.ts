/// <reference lib="dom" />
import { expect, test, type Page } from '../support/fixtures.ts'

test.use({ locale: 'en-US' })

/** Contrast ratio of two CSS colors as WCAG defines it. The browser resolves each color through a canvas, so any color syntax works. */
async function contrast(page: Page, foreground: string, background: string): Promise<number> {
  return page.evaluate(
    ([first, second]) => {
      const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
      const luminance = (color: string) => {
        context.clearRect(0, 0, 1, 1)
        context.fillStyle = color
        context.fillRect(0, 0, 1, 1)
        const [red, green, blue] = Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3)).map((value: number) => {
          const channel = value / 255
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
        })
        return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
      }
      const [lighter, darker] = [luminance(first), luminance(second)].toSorted((a, b) => b - a)
      return (lighter! + 0.05) / (darker! + 0.05)
    },
    [foreground, background] as const,
  )
}

/** The computed color of a token, such as `--selected`, as the page resolves it in its current color scheme. */
async function token(page: Page, name: string): Promise<string> {
  return page.evaluate((property) => {
    const probe = document.createElement('div')
    probe.style.color = `var(${property})`
    document.body.append(probe)
    const color = getComputedStyle(probe).color
    probe.remove()
    return color
  }, name)
}

const pairs: { foreground: string; background: string; minimum: number }[] = [
  { foreground: '--foreground', background: '--selected', minimum: 4.5 },
  { foreground: '--muted-foreground', background: '--selected', minimum: 4.5 },
  { foreground: '--primary', background: '--selected', minimum: 3 },
  { foreground: '--destructive', background: '--destructive-soft', minimum: 3 },
  { foreground: '--warning', background: '--warning-soft', minimum: 3 },
  { foreground: '--success', background: '--success-soft', minimum: 3 },
  { foreground: '--destructive', background: '--card', minimum: 3 },
  { foreground: '--warning', background: '--card', minimum: 3 },
  { foreground: '--primary', background: '--card', minimum: 3 },
  { foreground: '--muted-foreground', background: '--card', minimum: 3 },
  { foreground: '--muted-foreground', background: '--background', minimum: 4.5 },
  { foreground: '--primary-foreground', background: '--destructive', minimum: 4.5 },
  { foreground: '--primary-foreground', background: '--destructive-hover', minimum: 4.5 },
  { foreground: '--foreground', background: '--destructive-soft', minimum: 4.5 },
  { foreground: '--foreground', background: '--warning-soft', minimum: 4.5 },
  { foreground: '--foreground', background: '--success-soft', minimum: 4.5 },
]

for (const colorScheme of ['light', 'dark'] as const) {
  test(`controls stand out from the page in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const input = page.locator('main input').first()
    await expect(input).toBeVisible()
    const background = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)

    const border = await input.evaluate((element) => getComputedStyle(element).borderTopColor)
    expect(await contrast(page, border, background)).toBeGreaterThanOrEqual(3)

    await input.focus()
    await page.keyboard.press('Shift+Tab')
    await page.keyboard.press('Tab')
    const focused = await input.evaluate((element) => {
      const style = getComputedStyle(element)
      return { border: style.borderTopColor, outline: style.outlineColor, width: style.outlineWidth, offset: style.outlineOffset }
    })
    expect(await contrast(page, focused.border, background)).toBeGreaterThanOrEqual(3)
    expect(focused.outline).toBe(await token(page, '--foreground'))
    expect(focused).toMatchObject({ width: '2px', offset: '2px' })
    expect(await contrast(page, focused.outline, background)).toBeGreaterThanOrEqual(3)
  })

  test(`signs, chosen options and the selected surface reach their contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expect(page.locator('main input').first()).toBeVisible()
    for (const { foreground, background, minimum } of pairs) {
      const ratio = await contrast(page, await token(page, foreground), await token(page, background))
      expect(ratio, `${foreground} on ${background}`).toBeGreaterThanOrEqual(minimum)
    }
  })

  test(`staffing boxes stand out from the card in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    await expect(page.locator('main input').first()).toBeVisible()
    const edges = await page.evaluate(() => {
      const card = document.createElement('div')
      card.className = 'bg-card'
      document.body.append(card)
      const result = Object.fromEntries(
        ['accepted', 'tentative', 'declined', 'pending'].map((status) => {
          const box = document.createElement('span')
          box.dataset.slot = 'staffing-box'
          box.dataset.status = status
          card.append(box)
          return [status, getComputedStyle(box).borderTopColor]
        }),
      )
      const surface = getComputedStyle(card).backgroundColor
      card.remove()
      return { result, surface }
    })
    for (const [status, edge] of Object.entries(edges.result)) {
      expect(await contrast(page, edge, edges.surface), `${status} box`).toBeGreaterThanOrEqual(3)
    }
  })

  test(`read-only and disabled field share one look whose text reaches its contrast in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    const input = page.locator('main input').first()
    await expect(input).toBeVisible()
    const open = await input.evaluate((element) => getComputedStyle(element).backgroundColor)
    const locked = await input.evaluate((element: HTMLInputElement) => {
      element.readOnly = true
      const { color, backgroundColor, opacity } = getComputedStyle(element)
      return { color, backgroundColor, opacity }
    })
    expect(locked.backgroundColor).not.toBe(open)
    expect(locked.opacity).toBe('1')
    expect(await contrast(page, locked.color, locked.backgroundColor)).toBeGreaterThanOrEqual(4.5)
    const disabled = await input.evaluate((element: HTMLInputElement) => {
      element.readOnly = false
      element.disabled = true
      const { color, backgroundColor, opacity, borderColor } = getComputedStyle(element)
      return { color, backgroundColor, opacity, borderColor }
    })
    expect(disabled).toEqual({ ...locked, borderColor: locked.backgroundColor })
  })
}
