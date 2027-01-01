import { Link } from '@tanstack/react-router'
import { GatheringList } from '@/participation/GatheringList'
import { Section } from '@/components/Section'
import { useLocale, useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import type { ProjectGroup as Group } from './projectGroups'
import { projectSpan } from './projectSpan'

/** A project with its name as a link and its span in the head and its gatherings below. Inside the box of a year its head is an `h4` and its rows join the box instead of forming a card of their own. */
export function ProjectGroup({ group: { project, gatherings }, inYear }: { group: Group; inYear: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const Heading = inYear ? 'h4' : 'h3'
  const list = <GatheringList gatherings={gatherings} />

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', inYear ? 'pt-3' : 'not-first-of-type:mt-2')}>
      <Heading data-part="project" className={cn('flex min-w-0 flex-wrap items-baseline gap-x-3 font-heading text-base leading-tight font-(--font-weight-title)', inYear && 'px-4')}>
        <Link to="/projects/$projectId" params={{ projectId: String(project.id) }} className="min-w-0 wrap-anywhere">
          {project.name}
        </Link>
        <span className="font-sans text-sm font-normal text-muted-foreground">{projectSpan(project, locale, translate)}</span>
      </Heading>
      {gatherings.length > 0 &&
        (inYear ? (
          <div className="border-t border-border">{list}</div>
        ) : (
          <Section data-part="card" padded={false} className="overflow-hidden">
            {list}
          </Section>
        ))}
    </div>
  )
}
