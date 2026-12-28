import type { MouseEvent } from 'react'
import { mainId } from '@/app/frame'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'

export function SkipLink() {
  const translate = useTranslate()
  return (
    <Button
      asChild
      variant="outline"
      className="fixed top-4 z-60 mr-[calc(1rem+var(--safe-right))] ml-4 h-auto min-h-11 py-2 text-center whitespace-normal not-focus:not-active:sr-only not-focus:not-active:min-h-0"
    >
      <a href={`#${mainId}`} onClick={focusMain}>
        {translate('nav-skip-to-main')}
      </a>
    </Button>
  )
}

function focusMain(event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  const main = document.getElementById(mainId)
  if (!main) return
  main.tabIndex = -1
  main.addEventListener('blur', releaseMain)
  main.focus()
  if (main.getBoundingClientRect().top < 0) main.scrollIntoView()
}

function releaseMain(event: FocusEvent) {
  const main = event.currentTarget as HTMLElement
  const windowLostFocus = document.activeElement === main
  if (windowLostFocus) return
  main.removeAttribute('tabindex')
  main.removeEventListener('blur', releaseMain)
}
