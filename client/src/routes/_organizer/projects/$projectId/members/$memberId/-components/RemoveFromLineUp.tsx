import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from '@tanstack/react-router'
import { changeLineUp } from '@/api/generated/api'
import type { LineUpEntry } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { shownLongEnough } from '@/hooks/actionStore'
import { joinPlaces } from '@/l10n/places'
import { useLocale, useTranslate } from '@/l10n/translate'
import { messageOfAnswer } from '@/lib/refusal'

type RemoveFromLineUpProps = {
  projectId: number
  entry: LineUpEntry
  onQuestionChange: (open: boolean) => void
}

export function RemoveFromLineUp({ projectId, entry, onQuestionChange }: RemoveFromLineUpProps) {
  const translate = useTranslate()
  const { locale } = useLocale()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const name = `${entry.firstName} ${entry.lastName}`
  const standing = entry.gatherings.filter((gathering) => !gathering.ended && !gathering.cancelled && !gathering.takenOut)
  const lapsing = standing.filter((gathering) => gathering.keptBy.length === 0 && (gathering.status === 'accepted' || gathering.status === 'tentative')).length
  const kept = standing.filter((gathering) => gathering.keptBy.length > 0)
  const consequence = [
    translate('line-up-member-consequence', { name }),
    ...(lapsing > 0 ? [translate('line-up-member-lapse', { count: lapsing })] : []),
    ...(entry.link?.state === 'active' ? [translate('line-up-member-link')] : []),
    ...kept.map((gathering) => translate('line-up-member-stays', { name, title: gathering.title, others: joinPlaces(gathering.keptBy, locale) })),
  ].join(' ')

  async function remove() {
    const result = await changeLineUp(projectId, { removedMemberIds: [entry.memberId] })
    await shownLongEnough()
    if (result.status === 404) {
      await navigate({ to: '/gatherings' })
      return true
    }
    if (result.status !== 201) return messageOfAnswer(result)
    await queryClient.invalidateQueries({ predicate: ({ queryKey }) => /^\/api\/(projects|gatherings)(\/|$)/.test(String(queryKey[0])), refetchType: 'none' })
    await navigate({ to: '/projects/$projectId', params: { projectId: String(projectId) }, state: result.data.removed > 0 ? { lineUpRemoved: name } : {} })
    return true
  }

  return (
    <Section aria-labelledby="member-line-up-heading">
      <h2 id="member-line-up-heading">{translate('line-up-member-section')}</h2>
      <p className="mt-2 mb-3 max-w-reading wrap-anywhere">{consequence}</p>
      <DestructiveQuestion
        label={translate('line-up-member-remove')}
        title={translate('line-up-member-remove-title', { name })}
        description={consequence}
        runningText="running-save"
        onConfirm={remove}
        onOpenChange={onQuestionChange}
      />
    </Section>
  )
}
