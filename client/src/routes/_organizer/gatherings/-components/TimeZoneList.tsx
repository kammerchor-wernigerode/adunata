import { useState } from 'react'
import { Command, CommandInput, CommandItem, CommandList } from '@/components/ui/command'
import { cityOf } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { offsetTextAt } from './timeZoneOffset'

const entryClassName =
  'min-h-11 whitespace-normal wrap-anywhere forced-colors:outline-none forced-colors:data-[selected=true]:outline-2 forced-colors:data-[selected=true]:outline-solid forced-colors:data-[selected=true]:outline-[Highlight]'

const cityInArea = /^(Africa|America|Antarctica|Arctic|Asia|Atlantic|Australia|Europe|Indian|Pacific)\//

type Props = {
  value: string
  instanceTimeZone: string
  usedTimeZones: string[]
  wallClock: string
  onChoose: (timeZone: string) => void
}

export function TimeZoneList({ value, instanceTimeZone, usedTimeZones, wallClock, onChoose }: Props) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const [term, setTerm] = useState('')
  const [marked, setMarked] = useState(value)
  const [entries] = useState(() => {
    const kept = [instanceTimeZone, value, ...usedTimeZones]
    const keptCities = new Set(kept.map((timeZone) => cityOf(timeZone, translate)))
    const offered = Intl.supportedValuesOf('timeZone').filter((timeZone) => cityInArea.test(timeZone) && !keptCities.has(cityOf(timeZone, translate)))
    const others = new Set([...kept, ...offered])
    others.delete(instanceTimeZone)
    const entry = (timeZone: string) => ({ timeZone, city: cityOf(timeZone, translate), detail: [timeZone, offsetTextAt(timeZone, wallClock)].filter(Boolean).join(', ') })
    const byCity = new Intl.Collator(locale)
    return [entry(instanceTimeZone), ...[...others].map(entry).toSorted((a, b) => byCity.compare(a.city, b.city))]
  })
  const wanted = term.trim().toLocaleLowerCase(locale)
  const found = entries.filter(({ city, detail }) => [city, ...detail.split(', ')].some((text) => text.toLocaleLowerCase(locale).includes(wanted)))

  return (
    <Command label={translate('time-zone-search')} shouldFilter={false} value={marked} onValueChange={setMarked}>
      <CommandInput value={term} onValueChange={setTerm} placeholder={translate('time-zone-placeholder')} />
      <CommandList label={translate('time-zone-search')}>
        {found.map(({ timeZone, city, detail }) => (
          <CommandItem key={timeZone} value={timeZone} data-checked={timeZone === value} className={entryClassName} onSelect={() => onChoose(timeZone)}>
            <span className="min-w-0">
              {city}
              <span className="block text-muted-foreground">{detail}</span>
              {timeZone === instanceTimeZone && <span className="block text-muted-foreground">{translate('time-zone-instance')}</span>}
            </span>
          </CommandItem>
        ))}
      </CommandList>
      <p role="status" className="px-3 py-2 text-sm wrap-anywhere empty:p-0">
        {found.length === 0 && translate('time-zone-empty', { term })}
      </p>
    </Command>
  )
}
