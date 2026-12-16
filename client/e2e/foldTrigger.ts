/// <reference lib="dom" />
import { expect, type Locator, type Page } from './fixtures.ts'

type Lines = { left: string[]; right: string[]; top: string[]; bottom: string[] }

/** The colours of the visible lines of 1 px on each side of a fold trigger that forms the head of its card, from its own edge and the edge of the card or of the open content beside it, and the colour of the top edge of the card. */
function lines(trigger: Locator): Promise<{ lines: Lines; cardTop: string }> {
  return trigger.evaluate((button) => {
    const card = button.closest('section')!
    const content = card.querySelector('[data-slot=collapsible-content]')
    const background = getComputedStyle(card).backgroundColor
    const line = (element: Element | null, side: string) => {
      if (!element) return []
      const style = getComputedStyle(element)
      const colour = style.getPropertyValue(`border-${side}-color`)
      const drawn = style.getPropertyValue(`border-${side}-width`) === '1px' && style.getPropertyValue(`border-${side}-style`) !== 'none'
      return drawn && colour !== background ? [colour] : []
    }
    return {
      lines: {
        left: [...line(button, 'left'), ...line(card, 'left')],
        right: [...line(button, 'right'), ...line(card, 'right')],
        top: [...line(button, 'top'), ...line(card, 'top')],
        bottom: [...line(button, 'bottom'), ...(button.getAttribute('aria-expanded') === 'true' ? line(content, 'top') : line(card, 'bottom'))],
      },
      cardTop: getComputedStyle(card).borderTopColor,
    }
  })
}

function focusOutlineInsideCard(trigger: Locator) {
  return trigger.evaluate((button) => {
    const card = button.closest('section')!
    const style = getComputedStyle(button)
    const cardStyle = getComputedStyle(card)
    const outset = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth)
    const own = button.getBoundingClientRect()
    const box = card.getBoundingClientRect()
    const corners = button.getAttribute('aria-expanded') === 'true' ? ['top-left', 'top-right'] : ['top-left', 'top-right', 'bottom-left', 'bottom-right']
    return {
      focusVisible: button.matches(':focus-visible'),
      style: style.outlineStyle,
      width: style.outlineWidth,
      offset: style.outlineOffset,
      ownColour: style.outlineColor === style.color,
      inside:
        own.left - outset >= box.left + parseFloat(cardStyle.borderLeftWidth) &&
        own.right + outset <= box.right - parseFloat(cardStyle.borderRightWidth) &&
        own.top - outset >= box.top + parseFloat(cardStyle.borderTopWidth) &&
        own.bottom + outset <= box.bottom - parseFloat(cardStyle.borderBottomWidth),
      corners: corners.every((corner) => style.getPropertyValue(`border-${corner}-radius`) === cardStyle.getPropertyValue(`border-${corner}-radius`)),
    }
  })
}

/** Checks that a fold trigger that forms the head of its card shows exactly one visible line of 1 px on each side, in the colour of the top edge of its card outside forced colours, and its whole focus outline inside the card after Tab, at 1280 px, 600 px and 390 px, folded and open, in light and dark and while the operating system forces its own colours. */
export async function checkTriggerSpanningCard(page: Page, trigger: Locator, name: string): Promise<void> {
  for (const width of [1280, 600, 390]) {
    await page.setViewportSize({ width, height: 844 })
    for (const open of [false, true]) {
      if (((await trigger.getAttribute('aria-expanded')) === 'true') !== open) await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', String(open))
      await trigger.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()
      for (const forcedColors of ['none', 'active'] as const) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ forcedColors, colorScheme, reducedMotion: 'reduce' })
          const at = `${name} at ${width} px, ${open ? 'open' : 'folded'}, ${colorScheme} with forced colours ${forcedColors}`
          const { lines: drawn, cardTop } = await lines(trigger)
          expect(Object.values(drawn).map((side) => side.length), at).toEqual([1, 1, 1, 1])
          if (forcedColors === 'active') continue
          expect(Object.values(drawn).flat(), `colours of the lines of ${at}`).toEqual(Array(4).fill(cardTop))
          expect(await focusOutlineInsideCard(trigger), `focus outline of ${at}`).toEqual({ focusVisible: true, style: 'solid', width: '2px', offset: '-4px', ownColour: true, inside: true, corners: true })
        }
      }
    }
  }
  await page.emulateMedia({ forcedColors: 'none', colorScheme: 'light', reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1280, height: 800 })
}
