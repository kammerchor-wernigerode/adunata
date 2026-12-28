import { ChevronDownIcon } from 'lucide-react'
import type { ProjectPageGathering } from '@/api/generated/model'
import { GatheringSpan } from '@/components/GatheringSpan'
import { Section } from '@/components/Section'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { foldTriggerClasses } from '@/components/foldTrigger'
import { useTranslate } from '@/l10n/translate'
import { ownAnswer } from '@/participation/ownAnswer'
import { cn } from '@/lib/utils'

/** The past gatherings of a project behind a trigger that starts closed, each with its days and the own answer and without a form. */
export function PastGatherings({ gatherings, instanceTimeZone }: { gatherings: ProjectPageGathering[]; instanceTimeZone: string }) {
  const translate = useTranslate()
  return (
    <Collapsible asChild>
      <Section padded={false} className="overflow-hidden">
        <h2 className={foldTriggerClasses.heading}>
          <CollapsibleTrigger asChild>
            <Button variant="outline" className={cn('group h-auto min-h-11 w-full justify-start border-y-0 px-4 py-3 text-left font-heading text-base font-(--font-weight-title) whitespace-normal aria-expanded:bg-card', foldTriggerClasses.trigger)}>
              {translate('project-link-past', { count: gatherings.length })}
              <ChevronDownIcon aria-hidden className="transition-transform group-data-[state=open]:rotate-180" />
            </Button>
          </CollapsibleTrigger>
        </h2>
        <CollapsibleContent className="border-t border-border">
          <ul>
            {gatherings.map((gathering) => (
              <li key={gathering.id} className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 border-b border-border px-4 py-2.5 last:border-b-0">
                <span className="min-w-0 flex-[1_1_12rem]">
                  <span className="block font-medium wrap-anywhere">{gathering.title}</span>
                  <GatheringSpan gathering={gathering} instanceTimeZone={instanceTimeZone} className="block text-sm text-muted-foreground" />
                </span>
                <span className="text-sm">
                  {gathering.response ? translate('response-yours', { answer: ownAnswer(translate, gathering.response) }) : translate('project-link-no-response')}
                </span>
              </li>
            ))}
          </ul>
        </CollapsibleContent>
      </Section>
    </Collapsible>
  )
}
