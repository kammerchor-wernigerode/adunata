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
      className="fixed top-4 z-60 mx-4 h-auto min-h-11 py-2 text-center whitespace-normal not-focus:not-active:sr-only not-focus:not-active:min-h-0"
    >
      <a href={`#${mainId}`} onClick={focusMain}>
        {translate('nav-skip-to-main')}
      </a>
    </Button>
  )
}

function focusMain(event: MouseEvent) {
  event.preventDefault()
  const main = document.getElementById(mainId)
  if (!main) return
  main.tabIndex = -1
  main.addEventListener('blur', () => main.removeAttribute('tabindex'), { once: true })
  main.focus()
}
