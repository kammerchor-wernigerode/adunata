import { format, isAfter, isBefore, isSameDay, parseISO } from 'date-fns'
import { CalendarDays } from 'lucide-react'
import { useLayoutEffect, useState, type ComponentProps, type RefCallback } from 'react'
import { de, enUS } from 'react-day-picker/locale'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { useCoarsePointer } from '@/hooks/useCoarsePointer'
import { formatDay } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'

type DatePickerProps = Pick<ComponentProps<typeof Button>, 'className' | 'disabled' | 'aria-invalid' | 'aria-describedby' | 'aria-required'> & {
  ref?: RefCallback<HTMLElement>
  id: string
  labelId: string
  value: string
  onChange: (value: string) => void
  gridLabel: string
  navigationLabel: string
  displayFormat: Intl.DateTimeFormatOptions
  firstDay?: string
  lastDay?: string
  storedDay?: string | null
  openingDay?: string
}

/** A field for an ISO day such as 2027-03-14, the native one on a coarse pointer and otherwise a button that names the day and opens a calendar to choose another. The native one may hand over an empty day or one outside `firstDay` and `lastDay`. Its limits begin at `storedDay` when that lies before `firstDay`, because pickers move an earlier day to the limit. It takes its value outside of React, which would also make it the default that "Reset" on iOS restores. The day is a local date, so it never moves between time zones. The calendar disables days before `firstDay` and after `lastDay`, except the chosen day. While no day is chosen, it opens at the month of `openingDay`, or of `firstDay` without one. The native field ignores `openingDay`. */
export function DatePicker({
  id,
  labelId,
  value,
  onChange,
  gridLabel,
  navigationLabel,
  displayFormat,
  firstDay,
  lastDay,
  storedDay,
  openingDay,
  className,
  'aria-required': required,
  ...control
}: DatePickerProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const coarsePointer = useCoarsePointer()
  const [open, setOpen] = useState(false)
  useLayoutEffect(() => {
    const input = coarsePointer ? document.getElementById(id) : null
    if (input instanceof HTMLInputElement && input.value !== value) input.value = value
  })
  const selected = value ? parseISO(value) : undefined
  const first = firstDay ? parseISO(firstDay) : undefined
  const last = lastDay ? parseISO(lastDay) : undefined
  const opening = openingDay ? parseISO(openingDay) : first

  if (coarsePointer) {
    return (
      <div className="relative">
        <Input
          id={id}
          type="date"
          aria-labelledby={labelId}
          min={storedDay && firstDay && storedDay < firstDay ? storedDay : firstDay || undefined}
          max={lastDay || '9999-12-31'}
          onChange={(event) => onChange(event.target.value)}
          className="appearance-none pr-9 text-left [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-y-0 [&::-webkit-calendar-picker-indicator]:right-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-9 [&::-webkit-calendar-picker-indicator]:opacity-0 [&::-webkit-date-and-time-value]:text-left"
          aria-required={required}
          {...control}
        />
        <CalendarDays aria-hidden="true" className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
      </div>
    )
  }

  function choose(day: Date) {
    onChange(format(day, 'yyyy-MM-dd'))
    setOpen(false)
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          className={cn(
            'w-full justify-between border-input font-normal disabled:border-border disabled:bg-border disabled:text-foreground forced-colors:disabled:border-[GrayText] forced-colors:disabled:text-[GrayText]',
            className,
          )}
          aria-labelledby={`${labelId} ${id}-value`}
          {...control}
        >
          <span id={`${id}-value`}>{value ? formatDay(value, locale, displayFormat) : translate('date-picker-choose-day')}</span>
          <CalendarDays aria-hidden="true" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          required
          locale={locale === 'de' ? de : enUS}
          weekStartsOn={1}
          defaultMonth={selected ?? opening}
          selected={selected}
          onSelect={choose}
          disabled={(day) => !(selected && isSameDay(day, selected)) && ((!!first && isBefore(day, first)) || (!!last && isAfter(day, last)))}
          labels={{ labelGrid: () => gridLabel, labelNav: () => navigationLabel }}
        />
      </PopoverContent>
    </Popover>
  )
}
