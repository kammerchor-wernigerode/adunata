import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

/** Characters above which a description first shows eight lines and a button for the rest. */
const shortLength = 600

/** The description of a project with its line breaks, cut to eight lines when it is long until the reader asks for all of it. */
export function ProjectDescription({ description }: { description: string }) {
  const translate = useTranslate()
  const [whole, setWhole] = useState(Array.from(description).length <= shortLength)
  const text = useRef<HTMLParagraphElement>(null)
  return (
    <div className="flex max-w-reading flex-col items-start">
      <p ref={text} tabIndex={-1} className={cn('break-words whitespace-pre-line', !whole && 'line-clamp-8')}>{description}</p>
      {!whole && (
        <Button type="button" variant="link" className="px-0" onClick={() => {
            setWhole(true)
            text.current?.focus()
          }}>
          {translate('project-read-more')}
        </Button>
      )}
    </div>
  )
}
