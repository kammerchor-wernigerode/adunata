const roomAboveInRem = 8

export function accountMenuPlacement(trigger: Element) {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const { top } = trigger.getBoundingClientRect()
  const margin = rem / 2
  const aboveWindowEdge = top - window.innerHeight + margin
  return {
    collisionPadding: margin,
    sideOffset: top < roomAboveInRem * rem ? aboveWindowEdge : Math.max(rem / 4, aboveWindowEdge),
  }
}
