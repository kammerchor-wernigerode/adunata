import { useRef, useState, type CSSProperties } from 'react'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import { LockButton } from './LockButton'
import { placeOf, type Place } from './lockPlace'

type LockProps = { id?: string; name: string; explanation: string; describedBy?: string; inRow?: boolean }

export function Lock({ id, name, explanation, describedBy, inRow = false }: LockProps) {
  const translate = useTranslate()
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [{ gapBelow, ...place }, setPlace] = useState<Place>({ container: null, side: 'top', sideOffset: 0, gapBelow: 0 })

  function show() {
    if (trigger.current) setPlace(placeOf(trigger.current))
    setOpen(true)
  }

  return (
    <Tooltip
      open={open}
      onOpenChange={(next) => {
        if (next) show()
        else if (!trigger.current?.matches(':focus-visible')) setOpen(false)
      }}
    >
      <TooltipTrigger
        asChild
        onPointerDown={(event) => event.preventDefault()}
        onClick={(event) => {
          event.preventDefault()
          show()
        }}
      >
        <LockButton
          ref={trigger}
          id={id}
          size={inRow ? 'icon-sm' : 'icon'}
          className={cn(
            'text-muted-foreground forced-colors:border-[Canvas] forced-colors:disabled:border-[Canvas] hover:text-foreground focus-visible:relative focus-visible:z-1 disabled:border-transparent disabled:bg-transparent',
            inRow
              ? '-my-1 pointer-coarse:relative pointer-coarse:z-1 pointer-coarse:-my-2.5 pointer-coarse:-mr-3.5 pointer-coarse:size-11'
              : '-my-2.5 -mr-3.5 ml-1',
          )}
          aria-label={translate('settings-lock', { name, explanation })}
          describedBy={describedBy}
        />
      </TooltipTrigger>
      <TooltipContent
        {...place}
        collisionPadding={{ top: 16, right: 16, bottom: 16 + gapBelow, left: 16 }}
        style={{ '--gap-below': `${gapBelow}px` } as CSSProperties}
        className="data-[side=bottom]:translate-y-(--gap-below)"
        onEscapeKeyDown={() => setOpen(false)}
        onPointerDownOutside={(event) => {
          if (trigger.current?.contains(event.target as Node)) event.preventDefault()
          else setOpen(false)
        }}
      >
        {explanation}
      </TooltipContent>
    </Tooltip>
  )
}
