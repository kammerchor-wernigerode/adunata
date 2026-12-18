import { RadioGroup } from '@/components/ui/radio-group'
import { chipOnPage, RadioGroupChip } from '@/components/ui/radio-group-chip'
import { useTranslate } from '@/l10n/translate'
import type { Order } from './orderStorage'

export function GatheringOrder({ order, onChange }: { order: Order; onChange: (order: Order) => void }) {
  const translate = useTranslate()
  return (
    <RadioGroup variant="chip" value={order} onValueChange={(value) => onChange(value as Order)} aria-label={translate('gatherings-order')}>
      {(['project', 'date'] as const).map((option) => (
        <RadioGroupChip key={option} value={option} className={chipOnPage}>
          {translate(`gatherings-order-${option}`)}
        </RadioGroupChip>
      ))}
    </RadioGroup>
  )
}
