import { Link } from '@tanstack/react-router'
import { Pencil } from 'lucide-react'
import type { Gathering, ListedGathering } from '@/api/generated/model'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { joinPlaces } from '@/l10n/places'
import { withProbable } from '@/l10n/probable'
import { useLocale, useTranslate } from '@/l10n/translate'
import { DateBlock } from '@/components/DateBlock'
import { GatheringTimes } from '@/components/GatheringTimes'
import { dayOf } from '@/lib/dayOrTime'
import { cn } from '@/lib/utils'
import { GatheringResponses } from './GatheringResponses'

type Row = ListedGathering & { otherProjects?: string[] }

function isEditable({ cancelled, ended }: Gathering) {
  return !cancelled && !ended
}

/** Gatherings as rows inside a section: date block, title with places, and where their responses stand. A row under a project names the other projects of its gathering, any other row names all of them. */
export function GatheringList({ gatherings, projectId }: { gatherings: Row[]; projectId?: number }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const withActions = gatherings.some(({ gathering }) => isEditable(gathering))
  return (
    <ul className="divide-y divide-border">
      {gatherings.map((listed) => {
        const { gathering } = listed
        return (
          <li
            key={gathering.id}
            className={cn(
              'grid grid-cols-[var(--container-row-date)_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-3',
              withActions
                ? '@row-with-action/page:grid-cols-[var(--container-row-date)_minmax(0,1fr)_var(--container-row-action)] @columns/page:grid-cols-[var(--container-row-date)_minmax(0,1fr)_var(--container-row-responses)_var(--container-row-action)]'
                : '@columns/page:grid-cols-[var(--container-row-date)_minmax(0,1fr)_var(--container-row-responses)]',
            )}
          >
            <DateBlock firstDay={dayOf(gathering.start)} lastDay={dayOf(gathering.end)} cancelled={gathering.cancelled} />
            <div className="min-w-0">
              <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                <Link to="/gatherings/$gatheringId" params={{ gatheringId: String(gathering.id) }} className="min-w-0 font-medium wrap-anywhere">
                  {gathering.title}
                </Link>
                {gathering.cancelled && (
                  <Badge variant="outline" className="border-dashed text-muted-foreground">
                    {translate('gathering-cancelled')}
                  </Badge>
                )}
              </span>
              {gathering.places.length > 0 && (
                <p className="font-heading wrap-anywhere text-muted-foreground italic">{withProbable(joinPlaces(gathering.places, locale), gathering.placesProbable, 'at-start', translate)}</p>
              )}
              <GatheringTimes gathering={gathering} className="max-w-reading text-sm text-muted-foreground" />
              {listed.otherProjects && listed.otherProjects.length > 0 && (
                <p className="max-w-reading text-sm wrap-anywhere text-muted-foreground">{translate('project-also-in', { count: listed.otherProjects.length, names: joinPlaces(listed.otherProjects, locale) })}</p>
              )}
              {listed.otherProjects === undefined && gathering.projects.length > 0 && (
                <p className="max-w-reading text-sm wrap-anywhere text-muted-foreground">
                  {translate('gathering-part-of', { count: gathering.projects.length, names: joinPlaces(gathering.projects.map((project) => project.name), locale) })}
                </p>
              )}
            </div>
            <div className="col-[2/-1] min-w-0 text-sm text-muted-foreground @columns/page:col-[3] @columns/page:row-start-1 @columns/page:text-right">
              <GatheringResponses listed={listed} />
            </div>
            {isEditable(gathering) && (
              <Button
                asChild
                variant="ghost"
                size="icon"
                className="col-start-2 justify-self-end text-muted-foreground @row-with-action/page:col-start-3 @row-with-action/page:row-start-1 @columns/page:col-start-4"
              >
                <Link
                  to="/gatherings/$gatheringId/edit"
                  params={{ gatheringId: String(gathering.id) }}
                  search={projectId === undefined ? { from: 'list' } : { project: projectId }}
                  aria-label={translate('gathering-edit-title', { title: gathering.title })}
                >
                  <Pencil aria-hidden="true" />
                </Link>
              </Button>
            )}
          </li>
        )
      })}
    </ul>
  )
}
