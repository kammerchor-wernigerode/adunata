import type { MouseEvent } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { focusMain, mainId } from '@/lib/mainArea'

export function SkipLink() {
  const translate = useTranslate()
  return (
    <Button
      asChild
      variant="outline"
      className="fixed top-4 z-60 mr-[calc(1rem+var(--safe-right))] ml-4 h-auto min-h-11 py-2 text-center whitespace-normal not-focus:not-active:sr-only not-focus:not-active:min-h-0"
    >
      <a href={`#${mainId}`} onClick={skipToMain}>
        {translate('nav-skip-to-main')}
      </a>
    </Button>
  )
}

function skipToMain(event: MouseEvent) {
  if (event.ctrlKey || event.metaKey || event.shiftKey) return
  event.preventDefault()
  focusMain()
  const main = document.getElementById(mainId)
  if (main && main.getBoundingClientRect().top < 0) main.scrollIntoView()
}
