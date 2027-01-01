import type { ReactNode } from 'react'

export function GatheringSection({ title, emptyText, children }: { title: string; emptyText?: string | false; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 data-part="section-heading">{title}</h2>
      {emptyText && <p className="text-muted-foreground">{emptyText}</p>}
      {children}
    </section>
  )
}
