import { deleteMember } from '@/api/generated/api'
import type { Member } from '@/api/generated/model'
import { DestructiveQuestion } from '@/components/DestructiveQuestion'
import { Section } from '@/components/Section'
import { useTranslate } from '@/l10n/translate'
import { memberErrorMessage } from './memberErrorMessage'

type DeleteMemberProps = {
  member: Member
  locked: boolean
  onDeleted: () => Promise<void>
  onQuestionChange?: (open: boolean) => void
}

export function DeleteMember({ member, locked, onDeleted, onQuestionChange }: DeleteMemberProps) {
  const translate = useTranslate()
  const name = `${member.firstName} ${member.lastName}`
  const consequence = translate('member-delete-consequence', { name })

  async function remove() {
    const result = await deleteMember(member.id)
    if (result.status === 422) {
      const [reason] = result.data.errors
      return reason ? { reason: memberErrorMessage(translate, reason) } : false
    }
    if (result.status !== 204 && result.status !== 404) return false
    await onDeleted()
    return true
  }

  return (
    <Section aria-labelledby="delete-member-heading">
      <h2 id="delete-member-heading" className="font-heading text-lg">
        {translate('member-delete')}
      </h2>
      <p className="mt-2 mb-3 wrap-anywhere">{consequence}</p>
      <DestructiveQuestion
        label={translate('member-delete')}
        title={translate('member-delete-title', { name })}
        description={consequence}
        disabled={locked}
        onConfirm={remove}
        onOpenChange={onQuestionChange}
      />
    </Section>
  )
}
