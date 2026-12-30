import { useEffect, useRef, type ReactNode } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverAnchor, PopoverContent } from '@/components/ui/popover'
import { listId, optionId, type Suggestions } from './useSuggestions'

type Props = {
  suggestions: Suggestions
  children: ReactNode
}

export function SuggestionList({ suggestions: { id, shown, marked, close, choose }, children }: Props) {
  const list = useRef<HTMLDivElement>(null)
  const open = shown.length > 0

  useEffect(() => {
    if (marked !== undefined) list.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' })
  }, [marked])

  return (
    <Popover open={open} onOpenChange={close}>
      <PopoverAnchor asChild>{children}</PopoverAnchor>
      {open && (
        <PopoverContent
          ref={list}
          id={listId(id)}
          role="listbox"
          aria-labelledby={`${id}-label`}
          align="start"
          className="max-h-(--radix-popover-content-available-height) w-(--radix-popover-trigger-width) gap-0 overflow-y-auto p-1"
          onOpenAutoFocus={(event) => event.preventDefault()}
          onCloseAutoFocus={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => {
            if (event.isComposing) event.preventDefault()
          }}
          onInteractOutside={(event) => {
            if ((event.target as Element).id === id) event.preventDefault()
          }}
          onMouseDown={(event) => event.preventDefault()}
        >
          {shown.map((value, index) => (
            <Button
              key={value}
              id={optionId(id, index)}
              type="button"
              role="option"
              variant="ghost"
              tabIndex={-1}
              aria-selected={value === marked}
              onClick={() => choose(value)}
              className="h-auto min-h-11 cursor-default justify-start rounded-sm border-0 px-2 py-1.5 text-left text-sm font-normal whitespace-normal wrap-anywhere hover:bg-muted/50 aria-selected:bg-muted forced-colors:aria-selected:outline-2 forced-colors:aria-selected:-outline-offset-2 forced-colors:aria-selected:outline-[Highlight]"
            >
              {value}
            </Button>
          ))}
        </PopoverContent>
      )}
    </Popover>
  )
}
