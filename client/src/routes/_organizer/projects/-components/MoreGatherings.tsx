import { ChevronDownIcon } from 'lucide-react'
import type { ProjectGathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { GatheringList } from '@/participation/GatheringList'
import { edgeToEdgeClasses, foldTriggerClasses, usePageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

/** Gatherings behind a trigger that starts closed and looks like a year of past gatherings. */
export function MoreGatherings({ label, heading: Heading, gatherings }: { label: string; heading: 'h3' | 'h4'; gatherings: ProjectGathering[] }) {
  const width = usePageWidth()
  return (
    <Collapsible asChild>
      <Section padded={false} className="overflow-hidden">
        <Heading className={foldTriggerClasses.heading}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className={cn('group h-auto min-h-11 w-full justify-start border-y-0 px-4 py-3 text-left font-heading font-(--font-weight-title) whitespace-normal aria-expanded:bg-card', foldTriggerClasses.trigger, edgeToEdgeClasses[width].foldTriggerSides)}>
              {label}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </Heading>
        <CollapsibleContent className="border-t border-border">
          <GatheringList gatherings={gatherings} />
        </CollapsibleContent>
      </Section>
    </Collapsible>
  )
}
