const startSign = () => document.querySelector('[data-slot=start-sign]')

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
  const appeared = getComputedStyle(layer).visibility === 'visible'
  if (appeared && shortestTime) void shortestTime.finished.then(remove, remove)
  else remove()
}
