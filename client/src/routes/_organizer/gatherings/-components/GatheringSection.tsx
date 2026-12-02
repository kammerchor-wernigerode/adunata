import type { ReactNode } from 'react'
import type { ListedGathering } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'

export function GatheringSection({
  title,
  gatherings,
  children,
}: {
  title: string
  gatherings: ListedGathering[]
  children: ReactNode
}) {
  const translate = useTranslate()
  return (
    <section className="flex flex-col gap-3">
      <h2>{title}</h2>
      {gatherings.length === 0 ? <p className="text-muted-foreground">{translate('gatherings-none')}</p> : children}
    </section>
  )
}
