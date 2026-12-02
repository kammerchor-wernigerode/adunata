import { Link } from '@tanstack/react-router'
import type { ListedGathering } from '@/api/generated/model'
import { Section } from '@/components/Section'
import { Badge } from '@/components/ui/badge'
import { useTranslate } from '@/l10n/translate'
import { DateBlock } from './DateBlock'
import { GatheringResponses } from './GatheringResponses'

/** Gatherings as rows: date block, title with location, and where their responses stand. */
export function GatheringList({ gatherings }: { gatherings: ListedGathering[] }) {
  const translate = useTranslate()
  return (
    <Section padded={false} className="overflow-hidden">
      <ul className="divide-y divide-border">
        {gatherings.map((listed) => {
          const { gathering } = listed
          return (
            <li
              key={gathering.id}
              className="grid grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-x-4 gap-y-1 px-4 py-3 @columns/page:grid-cols-[4.5rem_minmax(0,1fr)_14rem]"
            >
              <DateBlock firstDay={gathering.firstDay} lastDay={gathering.lastDay} cancelled={gathering.cancelled} />
              <div className="min-w-0">
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <Link to="/gatherings/$gatheringId" params={{ gatheringId: String(gathering.id) }} className="font-medium break-words">
                    {gathering.title}
                  </Link>
                  {gathering.cancelled && (
                    <Badge variant="outline" className="border-dashed text-muted-foreground">
                      {translate('gathering-cancelled')}
                    </Badge>
                  )}
                </span>
                <p className="font-heading break-words text-muted-foreground italic">{gathering.location}</p>
              </div>
              <div className="col-start-2 min-w-0 text-sm text-muted-foreground @columns/page:col-start-3 @columns/page:row-start-1 @columns/page:text-right">
                <GatheringResponses listed={listed} />
              </div>
            </li>
          )
        })}
      </ul>
    </Section>
  )
}
