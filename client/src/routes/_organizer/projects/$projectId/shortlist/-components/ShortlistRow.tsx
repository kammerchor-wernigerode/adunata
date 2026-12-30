import type { Member } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'
import { MemberRow } from '@/participation/invite/MemberRow'
import { TextWithRoom } from '@/participation/invite/TextWithRoom'

type ShortlistRowProps = { member: Member; section?: string; label?: string; shortlisted: boolean; ticked: boolean; disabled: boolean; onTick: (ticked: boolean) => void }

export function ShortlistRow({ member, section, label, shortlisted, ticked, disabled, onTick }: ShortlistRowProps) {
  const translate = useTranslate()
  const inactive = member.active ? [] : [translate('member-inactive')]
  const tickedText = [translate(shortlisted ? 'shortlist-in' : 'shortlist-added'), ...inactive].join(', ')
  const clearedText = shortlisted ? [translate('shortlist-removed'), ...inactive].join(', ') : ''
  return (
    <MemberRow
      member={member}
      section={section}
      label={label}
      note={
        <TextWithRoom className="items-center" rooms={[tickedText, clearedText]}>
          {ticked ? tickedText : clearedText}
        </TextWithRoom>
      }
      ticked={ticked}
      disabled={disabled}
      onTick={onTick}
    />
  )
}
