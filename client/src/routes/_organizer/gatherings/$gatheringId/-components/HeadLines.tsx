import { Fragment, type ReactNode } from 'react'
import type { Gathering } from '@/api/generated/model'
import { GatheringTimes } from '@/components/GatheringTimes'
import { SkeletonWords } from '@/components/SkeletonWords'
import { formatDay } from '@/l10n/dates'
import { useLocale, useTranslate } from '@/l10n/translate'
import { type OptionalLine, optionalLines } from './optionalLines'
import { PartOfProjects } from './PartOfProjects'

const linesThatFillWindow = 40
const skeletonOf: Partial<Record<OptionalLine, { className?: string; mostLines?: number }>> = {
  times: { className: 'min-w-60' },
  projects: { className: 'text-sm', mostLines: linesThatFillWindow },
  description: { mostLines: linesThatFillWindow },
}

export function HeadLines({ gathering, asSkeleton = false }: { gathering: Gathering; asSkeleton?: boolean }) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const { cancelled, lastDayToAnswer, deadlinePassed } = gathering
  const contents: Record<OptionalLine, ReactNode> = {
    times: <GatheringTimes data-part="times" gathering={gathering} className={cancelled ? 'text-muted-foreground' : undefined} />,
    projects: <PartOfProjects data-part="projects" projects={gathering.projects} />,
    cancelled: (
      <p data-part="cancelled" id="gathering-cancelled" tabIndex={-1} className="font-semibold">
        {translate('gathering-cancelled')}
      </p>
    ),
    ended: <p data-part="ended" className="font-semibold">{translate('gathering-ended')}</p>,
    deadline: lastDayToAnswer && (
      <p data-part="deadline" className="text-muted-foreground">
        {translate(deadlinePassed ? 'gathering-deadline-passed' : 'gathering-deadline-ahead', {
          day: formatDay(lastDayToAnswer, locale),
        })}
      </p>
    ),
    description: <p data-part="description" className="max-w-reading wrap-anywhere whitespace-pre-line">{gathering.description}</p>,
  }
  return optionalLines(gathering).map((line) =>
    asSkeleton ? (
      <SkeletonWords key={line} data-part={line} {...skeletonOf[line]}>
        {contents[line]}
      </SkeletonWords>
    ) : (
      <Fragment key={line}>{contents[line]}</Fragment>
    ),
  )
}
