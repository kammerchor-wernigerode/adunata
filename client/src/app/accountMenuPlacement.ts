const roomAboveInRem = 8

export function accountMenuPlacement(trigger: Element) {
  const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize)
  const { top } = trigger.getBoundingClientRect()
  const margin = rem / 2
  return {
    collisionPadding: margin,
    sideOffset: top < roomAboveInRem * rem ? top - window.innerHeight + margin : rem / 4,
  }
}
