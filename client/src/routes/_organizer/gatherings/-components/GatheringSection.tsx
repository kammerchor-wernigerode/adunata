import type { ReactNode } from 'react'
import { useTranslate } from '@/l10n/translate'

export function GatheringSection({ title, empty, children }: { title: string; empty: boolean; children: ReactNode }) {
  const translate = useTranslate()
  return (
    <section className="flex flex-col gap-3">
      <h2>{title}</h2>
      {empty ? <p className="text-muted-foreground">{translate('gatherings-none')}</p> : children}
    </section>
  )
}
