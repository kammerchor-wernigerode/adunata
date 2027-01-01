import type { ReactNode } from 'react'
import type { Gathering } from '@/api/generated/model'
import { DayStrip } from '@/components/DayStrip'
import { NarrowColumn } from '@/components/NarrowColumn'
import { Section } from '@/components/Section'
import { SkeletonLine } from '@/components/SkeletonLine'
import { SkeletonWords } from '@/components/SkeletonWords'
import { TwoGroups } from '@/components/TwoGroups'
import { FieldGroup } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { useSkeletonShape } from '@/hooks/skeletonShape'
import { cityOf } from '@/l10n/dates'
import { useTranslate } from '@/l10n/translate'
import { dayOf, hasTimes } from '@/lib/dayOrTime'

const projectBars = ['w-40', 'w-32']

export function GatheringFormSkeleton({ gathering }: { gathering?: Gathering }) {
  const translate = useTranslate()
  const knowsProjects = useSkeletonShape((shape) => shape.projects)
  const inProject = gathering !== undefined && gathering.projectIds.length > 0
  const projects = inProject || (knowsProjects && !gathering?.cancelled)

  return (
    <NarrowColumn>
      <Section>
        <FieldGroup>
          <TwoGroups
            pair="insideCard"
            rightFirst
            right={
              projects && (
                <fieldset data-part="projects" className="min-w-0">
                  <SkeletonLine className="mb-1.5" bar="w-20" />
                  {projectBars.map((bar) => (
                    <div key={bar} className="flex h-11 items-center gap-3">
                      <Skeleton className="size-5 shrink-0 rounded-sm" />
                      <SkeletonLine className="flex-1" bar={bar} />
                    </div>
                  ))}
                </fieldset>
              )
            }
            left={
              <>
                {field('title', 'w-12', <Skeleton className="h-11 rounded-lg" />)}
                {field(
                  'places',
                  'w-14',
                  <>
                    <Skeleton className="h-11 rounded-lg" />
                    <SkeletonWords className="-mt-1 text-sm leading-normal">{translate('gathering-places-hint')}</SkeletonWords>
                  </>,
                )}
                {checkbox('places-probable', translate('gathering-places-probable'))}
                {field('description', 'w-24', <Skeleton className="h-16 rounded-lg" />)}
                {dayAndTime('first-day')}
                {dayAndTime('last-day')}
                {gathering && hasTimes(gathering) && checkbox('time-zones', translate('gathering-other-time-zone'), translate('gathering-other-time-zone-hint', { zone: cityOf(gathering.start.timeZone, translate) }))}
                {checkbox('days-probable', translate('gathering-days-probable'))}
                {gathering && (
                  <Skeleton data-part="day-strip" className="rounded-lg">
                    <div className="invisible">
                      <DayStrip firstDay={dayOf(gathering.start)} lastDay={dayOf(gathering.end)} />
                    </div>
                  </Skeleton>
                )}
                <div data-part="deadline" className="flex flex-col">
                  <SkeletonLine className="mb-1.5" bar="w-36" />
                  <SkeletonWords>{translate('gathering-deadline-question')}</SkeletonWords>
                  <Skeleton className="mt-4 h-11 rounded-lg" />
                  <Skeleton className="mt-2 h-11 rounded-lg" />
                  {(gathering?.responseDeadlineDays ?? 0) > 1 && <SkeletonWords className="mt-4">{translate('gathering-deadline-sentence')}</SkeletonWords>}
                </div>
                <div data-part="buttons" className="flex flex-wrap gap-3">
                  <Skeleton className="h-11 w-28 rounded-lg" />
                  <Skeleton className="h-11 w-24 rounded-lg" />
                </div>
                <div />
              </>
            }
          />
        </FieldGroup>
      </Section>
    </NarrowColumn>
  )
}

function field(part: string, labelBar: string, control: ReactNode) {
  return (
    <div data-part={part} className="flex flex-col gap-2">
      <SkeletonLine className="leading-snug" bar={labelBar} />
      {control}
    </div>
  )
}

function dayAndTime(part: string) {
  return (
    <div data-part={part} className="flex flex-wrap items-end gap-4">
      <div className="flex min-w-0 flex-[2_1_12rem] flex-col gap-2">
        <SkeletonLine className="leading-snug" bar="w-24" />
        <Skeleton className="h-11 rounded-lg" />
      </div>
      <div className="flex min-w-0 flex-[1_1_7rem] flex-col gap-2">
        <SkeletonLine className="leading-snug" bar="w-20" />
        <Skeleton className="h-11 rounded-lg" />
      </div>
    </div>
  )
}

function checkbox(part: string, label: string, hint?: string) {
  return (
    <div data-part={part}>
      <div className="flex items-center gap-3">
        <Skeleton className="size-5 shrink-0 rounded-sm" />
        <div className="flex min-h-11 min-w-0 flex-1 items-center py-2">
          <SkeletonWords>{label}</SkeletonWords>
        </div>
      </div>
      {hint && <SkeletonWords className="ml-8 text-sm leading-normal">{hint}</SkeletonWords>}
    </div>
  )
}
