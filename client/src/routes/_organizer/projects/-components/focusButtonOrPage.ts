export function focusButtonOrPage(buttonId: string) {
  if (document.activeElement !== document.body) return
  ;(document.getElementById(buttonId) ?? document.querySelector<HTMLElement>('main h1'))?.focus()
}
