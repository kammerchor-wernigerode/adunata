export function endStartSign(): void {
  const sign = document.querySelector('[data-slot=start-sign]')
  const layer = sign?.firstElementChild
  if (!sign || !layer) return
  const remove = () => sign.remove()
  const [shortestTime] = layer.getAnimations()
  const appeared = getComputedStyle(layer).visibility === 'visible'
  if (appeared && shortestTime) void shortestTime.finished.then(remove, remove)
  else remove()
}
