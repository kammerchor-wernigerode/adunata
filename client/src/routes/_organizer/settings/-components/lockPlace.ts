export type Place = { container: HTMLElement | null; side: 'top' | 'bottom'; sideOffset: number; gapBelow: number }

const arrowHeightInRem = 0.625
const arrowTipInRem = 0.25

export function placeOf(lock: HTMLElement): Place {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const box = lock.getBoundingClientRect()
  const icon = lock.firstElementChild?.getBoundingClientRect() ?? box
  const sideOffset = box.top - icon.top + (arrowTipInRem - arrowHeightInRem) * rem
  const container = lock.closest('main')
  const value = lock.closest('[data-slot=setting-row]')?.querySelector('dd')?.getBoundingClientRect()
  if (value && value.top >= box.top + box.height / 2) return { container, side: 'bottom', sideOffset, gapBelow: value.bottom - icon.bottom }
  return { container, side: 'top', sideOffset, gapBelow: 0 }
}
