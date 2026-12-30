import { useEffect, useState } from 'react'
import { useOverview } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { MailQuestion, type MailToAsk } from '@/components/MailQuestion'
import { rememberShape } from '@/hooks/skeletonShape'
import { useTranslate } from '@/l10n/translate'
import { availableData, isAreaOutOfDate, sourceOf } from '@/lib/source'
import { OverviewContent } from './OverviewContent'
import { OverviewSkeleton } from './OverviewSkeleton'

/** The responses of a gathering as an area of its page. Once the gathering is deleted, they are no longer asked for. */
export function Overview({ gathering, deleted, warnedAbove }: { gathering: Gathering; deleted: boolean; warnedAbove: boolean }) {
  const translate = useTranslate()
  const [mail, setMail] = useState<MailToAsk>()
  const query = useOverview(gathering.id, { query: { enabled: !deleted } })
  const overview = availableData(query)
  const sections = overview?.sections.length

  useEffect(() => {
    if (sections !== undefined) rememberShape({ sections })
  }, [sections])

  return (
    <>
      <Area
        name={translate('overview-title')}
        source={sourceOf(query).state}
        skeleton={<OverviewSkeleton remindable={!gathering.cancelled && !gathering.begun && !gathering.deadlinePassed} />}
        retry={query.refetch}
        headingId="overview-answered"
        headingComesWithData
        outOfDate={!warnedAbove && isAreaOutOfDate([query])}
        followsPageSkeleton
      >
        {(lastState) => overview && <OverviewContent gathering={gathering} overview={overview} lastState={lastState} onAsk={setMail} />}
      </Area>
      <MailQuestion mail={mail} onClose={() => setMail(undefined)} />
    </>
  )
}
