export const mainId = 'main-content'

export function focusMain(options?: FocusOptions) {
  const main = document.getElementById(mainId)
  if (!main) return
  main.tabIndex = -1
  main.addEventListener('blur', releaseMain)
  main.focus(options)
}

function releaseMain(event: FocusEvent) {
  const main = event.currentTarget as HTMLElement
  const windowLostFocus = document.activeElement === main
  if (windowLostFocus) return
  main.removeAttribute('tabindex')
  main.removeEventListener('blur', releaseMain)
}
