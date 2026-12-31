export function focusButtonOrPage(buttonId: string) {
  ;(document.getElementById(buttonId) ?? document.querySelector<HTMLElement>('main h1'))?.focus()
}
