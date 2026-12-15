import { ChevronDownIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { edgeToEdgeClasses, usePageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

type YearBoxProps = {
  year: string
  /** The number of entries of the year, such as "2 gatherings". */
  count: string
  heading: 'h3' | 'h4'
  open: boolean
  onOpenChange: (open: boolean) => void
  children: ReactNode
}

/** A year that opens and closes, its button inside a heading with the year and its number of entries. */
export function YearBox({ year, count, heading: Heading, open, onOpenChange, children }: YearBoxProps) {
  const width = usePageWidth()
  return (
    <Collapsible open={open} onOpenChange={onOpenChange} asChild>
      <Section padded={false} className="overflow-hidden">
        <Heading>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className={cn('group h-auto w-full justify-start rounded-none border-y-0 px-4 py-3 font-heading font-(--font-weight-title) aria-expanded:bg-card', edgeToEdgeClasses[width].foldTriggerSides)}>
              {year}{' '}
              <span className="font-sans text-sm font-normal text-muted-foreground">{count}</span>
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </Heading>
        <CollapsibleContent className="border-t border-border">{children}</CollapsibleContent>
      </Section>
    </Collapsible>
  )
}
