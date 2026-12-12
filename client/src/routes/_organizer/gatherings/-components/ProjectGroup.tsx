import { Link } from '@tanstack/react-router'
import { GatheringList } from '@/components/GatheringList'
import { Section } from '@/components/Section'
import { formatSpan } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { cn } from '@/lib/utils'
import type { ProjectGroup as Group } from './projectGroups'

/** A project with its name as a link and its span in the head and its gatherings below. An `h4` group stands inside the box of a year, so its rows join the box instead of forming a card of their own. */
export function ProjectGroup({ group: { project, gatherings }, heading: Heading }: { group: Group; heading: 'h3' | 'h4' }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const inYear = Heading === 'h4'
  const span = project.firstDay && project.lastDay ? formatSpan(project.firstDay, project.lastDay, locale) : translate('project-no-gatherings')
  const list = <GatheringList gatherings={gatherings} />

  return (
    <div className={cn('flex min-w-0 flex-col gap-2', inYear ? 'pt-3' : 'not-first-of-type:mt-2')}>
      <Heading className={cn('flex min-w-0 flex-wrap items-baseline gap-x-3 font-heading text-base leading-tight font-[650]', inYear && 'px-4')}>
        <Link to="/projects/$projectId" params={{ projectId: String(project.id) }} className="min-w-0 wrap-anywhere">
          {project.name}
        </Link>
        <span className="font-sans text-sm font-normal text-muted-foreground">{span}</span>
      </Heading>
      {gatherings.length > 0 &&
        (inYear ? (
          <div className="border-t border-border">{list}</div>
        ) : (
          <Section padded={false} className="overflow-hidden">
            {list}
          </Section>
        ))}
    </div>
  )
}
