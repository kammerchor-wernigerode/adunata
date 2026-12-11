import { ChevronDownIcon } from 'lucide-react'
import type { ProjectGathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { GatheringList } from '../../gatherings/-components/GatheringList'

/** Gatherings behind a trigger that starts closed and looks like a year of past gatherings. */
export function MoreGatherings({ label, heading: Heading, gatherings }: { label: string; heading: 'h3' | 'h4'; gatherings: ProjectGathering[] }) {
  return (
    <Collapsible asChild>
      <Section padded={false} className="overflow-hidden">
        <Heading>
          <CollapsibleTrigger asChild>
            <Button variant="ghost" className="group h-auto min-h-11 w-full justify-start rounded-none px-4 py-3 text-left font-heading font-[650] whitespace-normal aria-expanded:bg-transparent">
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
