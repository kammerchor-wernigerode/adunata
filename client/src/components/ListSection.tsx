import type { ComponentProps } from 'react'
import { Section } from '@/components/Section'

export function ListSection({ className, children, ...props }: ComponentProps<'div'>) {
  return (
    <div data-slot="sections" className="@container/list edge-to-edge:after-section:-mt-2" {...props}>
      <Section padded={false} className={className}>
        {children}
      </Section>
    </div>
  )
}
