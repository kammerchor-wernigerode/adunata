export function focusArrival() {
  if (document.querySelector('[data-slot=sheet-content]')) return
  const main = document.querySelector('main')
  const arrival = main?.querySelector<HTMLElement>('[data-arrival-focus]') ?? main?.querySelector<HTMLElement>('h1')
  arrival?.focus()
}
