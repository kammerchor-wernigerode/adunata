export function focusButtonOrPage(buttonId: string) {
  if (document.activeElement !== document.body) return
  const button = document.getElementById(buttonId)
  if (button) button.focus()
  else document.querySelector<HTMLElement>('main h1')?.focus({ preventScroll: true })
}
