const startSign = () => document.querySelector('[data-slot=start-sign]')
const hasAppeared = (layer: Element) => getComputedStyle(layer).visibility === 'visible'

export function countStartSignFromItsFirstFrame(): void {
  const layer = startSign()?.firstElementChild
  layer?.addEventListener('animationstart', ({ target }) => {
    const [shortestTime] = layer.getAnimations()
    if (target === layer && shortestTime?.effect) shortestTime.currentTime = shortestTime.effect.getComputedTiming().delay ?? null
  })
}

export function endStartSign(): void {
  const sign = startSign()
  const layer = sign?.firstElementChild
  if (!sign || !layer) return
  const remove = () => sign.remove()
  const [shortestTime] = layer.getAnimations()
  if (hasAppeared(layer) && shortestTime) void shortestTime.finished.then(remove, remove)
  else remove()
}

export function endStartSignBeforeItAppears(): void {
  const sign = startSign()
  if (sign?.firstElementChild && !hasAppeared(sign.firstElementChild)) sign.remove()
}
