/// <reference lib="dom" />
import { expect, type Locator, type Page } from './fixtures.ts'
import { untilSettled } from './settled.ts'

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

function focusOutline(trigger: Locator) {
  return trigger.evaluate((button) => {
    const card = button.closest('section')!
    const style = getComputedStyle(button)
    const cardStyle = getComputedStyle(card)
    const outset = parseFloat(style.outlineOffset) + parseFloat(style.outlineWidth)
    const own = button.getBoundingClientRect()
    const outline = { left: own.left - outset, right: own.right + outset, top: own.top - outset, bottom: own.bottom + outset }
    const clips = (element: Element) => {
      const { overflowX, overflowY } = getComputedStyle(element)
      return overflowX !== 'visible' || overflowY !== 'visible'
    }
    const ancestors: Element[] = []
    for (let element = button.parentElement; element; element = element.parentElement) if (element === card || clips(element)) ancestors.push(element)
    const outside = ancestors.flatMap((element) => {
      const box = element.getBoundingClientRect()
      const edges = getComputedStyle(element)
      const name = element === card ? 'card' : `${element.tagName.toLowerCase()}${element.id ? `#${element.id}` : ''}${element.getAttribute('data-slot') ? `[data-slot=${element.getAttribute('data-slot')}]` : ''}`
      const inside = {
        left: outline.left >= box.left + parseFloat(edges.borderLeftWidth),
        right: outline.right <= box.right - parseFloat(edges.borderRightWidth),
        top: outline.top >= box.top + parseFloat(edges.borderTopWidth),
        bottom: outline.bottom <= box.bottom - parseFloat(edges.borderBottomWidth),
      }
      return Object.entries(inside)
        .filter(([, holds]) => !holds)
        .map(([edge]) => `${edge} edge leaves ${name}`)
    })
    const corners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((corner) => style.getPropertyValue(`border-${corner}-radius`))
    const cardCorners = ['top-left', 'top-right', 'bottom-left', 'bottom-right'].map((corner) => cardStyle.getPropertyValue(`border-${corner}-radius`))
    const open = button.getAttribute('aria-expanded') === 'true'
    const expected = open ? [cardCorners[0], cardCorners[1], '0px', '0px'] : cardCorners
    return {
      focusVisible: button.matches(':focus-visible'),
      style: style.outlineStyle,
      width: style.outlineWidth,
      offset: style.outlineOffset,
      ownColour: style.outlineColor === style.color,
      outside,
      corners: { topLeft: corners[0], topRight: corners[1], bottomLeft: corners[2], bottomRight: corners[3] },
      expectedCorners: { topLeft: expected[0], topRight: expected[1], bottomLeft: expected[2], bottomRight: expected[3] },
    }
  })
}

/** Checks that a fold trigger that forms the head of its card shows exactly one visible line of 1 px on each side, in the colour of the top edge of its card outside forced colours, its corners, straight at the bottom while open, and its whole focus outline inside the card and every ancestor that clips after Tab, at 1280 px, 600 px and 390 px, folded and open, in light and dark and while the operating system forces its own colours. */
export async function checkTriggerSpanningCard(page: Page, trigger: Locator, name: string): Promise<void> {
  for (const width of [1280, 600, 390]) {
    await page.setViewportSize({ width, height: 844 })
    await untilSettled(page)
    for (const open of [false, true]) {
      if (((await trigger.getAttribute('aria-expanded')) === 'true') !== open) await trigger.click()
      await expect(trigger).toHaveAttribute('aria-expanded', String(open))
      await trigger.focus()
      await page.keyboard.press('Shift+Tab')
      await page.keyboard.press('Tab')
      await expect(trigger).toBeFocused()
      for (const forcedColors of ['none', 'active'] as const) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ forcedColors, colorScheme })
          const at = `${name} at ${width} px, ${open ? 'open' : 'folded'}, ${colorScheme} with forced colours ${forcedColors}`
          const { lines: drawn, cardTop } = await lines(trigger)
          expect(Object.fromEntries(Object.entries(drawn).map(([side, colours]) => [side, colours.length])), `lines per side of ${at}`).toEqual({ left: 1, right: 1, top: 1, bottom: 1 })
          if (forcedColors === 'active') continue
          expect(Object.values(drawn).flat(), `colours of the lines of ${at}`).toEqual(Array(4).fill(cardTop))
          const { corners, expectedCorners, ...outline } = await focusOutline(trigger)
          expect(corners, `corners of ${at}`).toEqual(expectedCorners)
          expect(outline, `focus outline of ${at}`).toEqual({ focusVisible: true, style: 'solid', width: '2px', offset: '-4px', ownColour: true, outside: [] })
        }
      }
    }
  }
  await page.emulateMedia({ forcedColors: 'none', colorScheme: 'light' })
  await page.setViewportSize({ width: 1280, height: 800 })
}
