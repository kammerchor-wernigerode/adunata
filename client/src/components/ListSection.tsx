import type { ReactNode } from 'react'
import { Section } from '@/components/Section'

export function ListSection({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div data-slot="sections" className="@container/list edge-to-edge:[:is([data-slot=section],[data-slot=sections])+&]:-mt-2">
      <Section padded={false} className={className}>
        {children}
      </Section>
    </div>
  )
}
