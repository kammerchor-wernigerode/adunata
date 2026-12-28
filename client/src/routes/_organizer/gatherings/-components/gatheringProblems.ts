import type { GatheringInput, FieldError as ServerFieldError } from '@/api/generated/model'
import { trimmed } from '@/lib/invisibleCharacter'

export function gatheringProblems({ title, places, firstDay, lastDay }: GatheringInput, today: string, storedFirstDay: string | undefined): ServerFieldError[] {
  const problems: ServerFieldError[] = []
  if (!trimmed(title)) problems.push({ field: 'title', code: 'required' })
  if (places.length === 0) problems.push({ field: 'places', code: 'required' })
  if (!firstDay) problems.push({ field: 'firstDay', code: 'required' })
  else if (firstDay < today && firstDay !== storedFirstDay) problems.push({ field: 'firstDay', code: 'firstDayInPast' })
  if (!lastDay) problems.push({ field: 'lastDay', code: 'required' })
  else if (firstDay && lastDay < firstDay) problems.push({ field: 'lastDay', code: 'beforeFirstDay' })
  return problems
}
