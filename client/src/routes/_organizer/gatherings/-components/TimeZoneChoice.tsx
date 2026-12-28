import { useState } from 'react'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { cityOf } from '@/l10n/dates'
import { useTranslate } from '@/l10n/translate'
import { TimeZoneField } from './TimeZoneField'

export type ZoneName = 'startZone' | 'endZone'

type End = { value: string; stored?: string; wallClock: string; error?: string }

type Props = {
  id: string
  instanceTimeZone: string
  otherZones: boolean
  onOtherZones: (otherZones: boolean) => void
  start: End
  end: End
  onChange: (zones: Partial<Record<ZoneName, string>>) => void
}

export function TimeZoneChoice({ id, instanceTimeZone, otherZones, onOtherZones, start, end, onChange }: Props) {
  const translate = useTranslate()
  const [movedZone, setMovedZone] = useState('')

  const usedTimeZones = [start.value, end.value, start.stored, end.stored].filter((timeZone) => timeZone !== undefined)

  function chooseStart(timeZone: string) {
    const follows = start.value === end.value
    setMovedZone(follows ? timeZone : '')
    onChange(follows ? { startZone: timeZone, endZone: timeZone } : { startZone: timeZone })
  }

  function chooseEnd(timeZone: string) {
    setMovedZone('')
    onChange({ endZone: timeZone })
  }

  function field(name: ZoneName, label: string, { value, wallClock, error }: End, choose: (timeZone: string) => void) {
    return (
      <Field data-invalid={error ? true : undefined}>
        <FieldLabel id={`${id}-${name}-label`} htmlFor={`${id}-${name}`}>
          {label}
        </FieldLabel>
        <TimeZoneField
          id={`${id}-${name}`}
          labelId={`${id}-${name}-label`}
          value={value}
          instanceTimeZone={instanceTimeZone}
          usedTimeZones={usedTimeZones}
          wallClock={wallClock}
          onChange={choose}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-${name}-error` : undefined}
        />
        <FieldError id={`${id}-${name}-error`} errors={error ? [{ message: error }] : []} />
      </Field>
    )
  }

  return (
    <>
      <div>
        <div className="flex items-center gap-3">
          <Checkbox id={`${id}-otherZones`} checked={otherZones} onCheckedChange={(checked) => onOtherZones(checked === true)} aria-describedby={`${id}-otherZones-hint`} />
          <label htmlFor={`${id}-otherZones`} className="flex min-h-11 min-w-0 flex-1 items-center py-2 wrap-anywhere">
            {translate('gathering-other-time-zone')}
          </label>
        </div>
        <FieldDescription id={`${id}-otherZones-hint`} className="pl-8">
          {translate('gathering-other-time-zone-hint', { zone: cityOf(instanceTimeZone, translate) })}
        </FieldDescription>
      </div>
      {otherZones && (
        <div className="grid items-start gap-4 @field/field-group:grid-cols-2">
          {field('startZone', translate('gathering-start-time-zone'), start, chooseStart)}
          {field('endZone', translate('gathering-end-time-zone'), end, chooseEnd)}
        </div>
      )}
      <p role="status" className="sr-only">
        {movedZone && translate('gathering-end-time-zone-moved', { zone: cityOf(movedZone, translate) })}
      </p>
    </>
  )
}
