import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import { changeLineUpAt, useListLineUpAt } from '@/api/generated/api'
import type { Gathering } from '@/api/generated/model'
import { Area } from '@/components/Area'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { shownLongEnough } from '@/hooks/actionStore'
import { useFailedToLoad } from '@/hooks/useFailedToLoad'
import { useFocusAfterQuestion } from '@/hooks/useFocusAfterQuestion'
import { useTranslate } from '@/l10n/translate'
import { availableData, isAreaOutOfDate, isGone } from '@/lib/source'
import { messageOfAnswer } from '@/lib/refusal'

type TakeOffGatheringProps = {
  gathering: Gathering
  invitationId: number
  name: string
  warnedAbove: boolean
  onQuestionChange: (asking: boolean) => void
}

export function TakeOffGathering({ gathering, invitationId, name, warnedAbove, onQuestionChange }: TakeOffGatheringProps) {
  const translate = useTranslate()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const failedToLoad = useFailedToLoad()
  const [asking, setAsking] = useState(false)
  const open = gathering.projectIds.length > 0 && !gathering.cancelled && !gathering.ended
  const lineUpQuery = useListLineUpAt(gathering.id, { query: { enabled: open } })
  const lineUp = open ? availableData(lineUpQuery) : undefined
  const offered = lineUp?.some((member) => member.invitationId === invitationId && !member.takenOut) === true
  const shown = offered || asking
  useFocusAfterQuestion(asking, shown ? 'section' : 'none')
  const failed = open && !lineUp && !asking && !isGone(lineUpQuery) && failedToLoad(lineUpQuery)
  const consequence = translate('taken-out-consequence', { name })

  function keepSectionWhileAsking(questionOpen: boolean) {
    setAsking(questionOpen)
    onQuestionChange(questionOpen)
  }

  async function takeOff() {
    const result = await changeLineUpAt(gathering.id, { takeOff: [invitationId] })
    if (result.status !== 200) return messageOfAnswer(result, { gone: 'error-gathering-gone' })
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
    await shownLongEnough()
    await navigate({ to: '/gatherings/$gatheringId', params: { gatheringId: String(gathering.id) }, state: result.data.takenOff > 0 ? { takenOff: name } : {} })
    return true
  }

  return (
    <Area name={translate('taken-out-section')} source={failed ? 'failed' : 'loaded'} skeleton={null} retry={lineUpQuery.refetch} headingId="this-gathering-heading" headingComesWithData outOfDate={offered && !warnedAbove && isAreaOutOfDate([lineUpQuery])}>
      {(lastState) => shown && (
        <Section aria-labelledby="this-gathering-heading">
          <h2 id="this-gathering-heading" tabIndex={-1}>
            {translate('taken-out-section')}
          </h2>
          {lastState && <div className="mt-2">{lastState}</div>}
          <p className="mt-2 mb-3 wrap-anywhere">{consequence}</p>
          <DestructiveQuestion
            label={translate('taken-out-take-off')}
            accessibleLabel={translate('taken-out-take-off-name', { name })}
            title={translate('taken-out-take-off-title', { name })}
            description={consequence}
            runningText="running-save"
            onConfirm={takeOff}
            onOpenChange={keepSectionWhileAsking}
          />
        </Section>
      )}
    </Area>
  )
}
