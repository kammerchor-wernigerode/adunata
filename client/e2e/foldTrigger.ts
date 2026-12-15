/// <reference lib="dom" />
import { expect, type Locator, type Page } from './fixtures.ts'

type Lines = { left: number; right: number; top: number; bottom: number }

/** The number of visible lines of 1 px on each side of a fold trigger that forms the head of its card, counting its own edge and the edge of the card or of the open content beside it. */
function lines(trigger: Locator): Promise<Lines> {
  return trigger.evaluate((button) => {
    const card = button.closest('section')!
    const content = card.querySelector('[data-slot=collapsible-content]')
    const background = getComputedStyle(card).backgroundColor
    const line = (element: Element | null, side: string) => {
      if (!element) return 0
      const style = getComputedStyle(element)
      const drawn = style.getPropertyValue(`border-${side}-width`) === '1px' && style.getPropertyValue(`border-${side}-style`) !== 'none'
      return drawn && style.getPropertyValue(`border-${side}-color`) !== background ? 1 : 0
    }
    return {
      left: line(button, 'left') + line(card, 'left'),
      right: line(button, 'right') + line(card, 'right'),
      top: line(button, 'top') + line(card, 'top'),
      bottom: line(button, 'bottom') + (button.getAttribute('aria-expanded') === 'true' ? line(content, 'top') : line(card, 'bottom')),
    }
  })
}

/** Checks that a fold trigger that forms the head of its card shows exactly one visible line of 1 px on each side, at 1280 px and 390 px, folded and open, in light and dark and while the operating system forces its own colours. */
export async function checkTriggerSpanningCard(page: Page, trigger: Locator, name: string): Promise<void> {
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const open of [false, true]) {
      if (((await trigger.getAttribute('aria-expanded')) === 'true') !== open) await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', String(open))
      for (const forcedColors of ['none', 'active'] as const) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ forcedColors, colorScheme })
          expect(await lines(trigger), `${name} at ${width} px, ${open ? 'open' : 'folded'}, ${colorScheme} with forced colours ${forcedColors}`).toEqual({ left: 1, right: 1, top: 1, bottom: 1 })
        }
      }
    }
  }
  await page.emulateMedia({ forcedColors: 'none', colorScheme: 'light' })
  await page.setViewportSize({ width: 1280, height: 800 })
}
