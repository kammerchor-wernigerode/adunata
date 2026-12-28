import { ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cityOf } from '@/l10n/dates'
import { useTranslate } from '@/l10n/translate'
import { TimeZoneList } from './TimeZoneList'
import { offsetTextAt } from './timeZoneOffset'

type Props = {
  id: string
  labelId: string
  value: string
  instanceTimeZone: string
  storedTimeZone?: string
  wallClock: string
  onChange: (timeZone: string) => void
  'aria-invalid'?: true
  'aria-describedby'?: string
}

export function TimeZoneField({ id, labelId, value, instanceTimeZone, storedTimeZone, wallClock, onChange, ...described }: Props) {
  const translate = useTranslate()
  const [open, setOpen] = useState(false)
  const offset = offsetTextAt(value, wallClock)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          aria-labelledby={`${labelId} ${id}-value`}
          className="h-auto min-h-11 w-full justify-between border-input py-2 text-left font-normal whitespace-normal"
          {...described}
        >
          <span id={`${id}-value`} className="min-w-0 wrap-anywhere">
            {cityOf(value, translate)}
            {offset && ` (${offset})`}
          </span>
          <ChevronDown aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-labelledby={labelId} className="max-h-[max(50dvh-2.5rem,9rem)] w-(--radix-popover-trigger-width) max-w-[calc(100vw-2rem)] min-w-[min(18rem,calc(100vw-2rem))] p-0">
        <TimeZoneList
          value={value}
          instanceTimeZone={instanceTimeZone}
          storedTimeZone={storedTimeZone}
          wallClock={wallClock}
          onChoose={(timeZone) => {
            setOpen(false)
            if (timeZone !== value) onChange(timeZone)
          }}
        />
      </PopoverContent>
    </Popover>
  )
}
