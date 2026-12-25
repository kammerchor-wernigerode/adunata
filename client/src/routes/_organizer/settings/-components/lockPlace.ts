export type Place = { container: HTMLElement | null; side: 'top' | 'bottom'; sideOffset: number }

const arrowHeightInRem = 0.625
const arrowTipInRem = 0.25

export function placeOf(lock: HTMLElement): Place {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const arrow = (arrowTipInRem - arrowHeightInRem) * rem
  const container = lock.closest('main')
  const box = lock.getBoundingClientRect()
  const value = lock.closest('[data-slot=setting-row]')?.querySelector('dd')?.getBoundingClientRect()
  if (value && value.top >= box.top + box.height / 2) return { container, side: 'bottom', sideOffset: value.bottom - box.bottom + arrow }
  const icon = lock.firstElementChild?.getBoundingClientRect() ?? box
  return { container, side: 'top', sideOffset: box.top - icon.top + arrow }
}
