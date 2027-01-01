import type { LineUpMember } from '@/api/generated/model'
import { useTranslate } from '@/l10n/translate'

export function SheetMusicCount({ members }: { members: LineUpMember[] }) {
  const translate = useTranslate()
  const paper = members.filter((member) => member.sheetMusicForm === 'paper').length
  const digital = members.filter((member) => member.sheetMusicForm === 'digital').length
  if (paper + digital === 0) return null
  const parts = [
    { id: 'line-up-sheet-music-paper', count: paper },
    { id: 'line-up-sheet-music-digital', count: digital },
    { id: 'line-up-sheet-music-none', count: members.length - paper - digital },
  ] as const
  const named = parts.filter(({ count }) => count > 0).map(({ id, count }) => translate(id, { count }))
  return <p className="text-muted-foreground">{translate('line-up-sheet-music', { parts: named.join(', ') })}</p>
}
