import { afterEach, beforeEach } from 'vitest'
import { signTimes } from '@/hooks/actionStore'
import { emulateMedia } from '@/testing/media'

const realTimes = { ...signTimes }

export function showSignsAtOnce() {
  beforeEach(() => {
    Object.assign(signTimes, { delay: 0, minimum: 0 })
  })
  afterEach(() => {
    Object.assign(signTimes, realTimes)
  })
}

export function reduceMotion() {
  emulateMedia('(prefers-reduced-motion: reduce)')
}

export function isLocked(button: HTMLElement) {
  return button.getAttribute('aria-disabled') === 'true' && !button.matches(':disabled')
}

export function labelOf(element: Element) {
  const copy = element.cloneNode(true) as Element
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return copy.textContent
}

export function spinningControls() {
  return Array.from(document.querySelectorAll('[data-slot=spinner]'), (spinner) => spinner.closest('button, a'))
}
