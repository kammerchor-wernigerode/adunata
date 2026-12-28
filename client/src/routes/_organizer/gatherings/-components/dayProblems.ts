import type { FieldError as ServerFieldError } from '@/api/generated/model'

type Days = { firstDay: string; lastDay: string }

export function dayProblems({ firstDay, lastDay }: Days, today: string, storedFirstDay: string | undefined): ServerFieldError[] {
  const problems: ServerFieldError[] = []
  if (!firstDay) problems.push({ field: 'firstDay', code: 'required' })
  else if (firstDay < today && firstDay !== storedFirstDay) problems.push({ field: 'firstDay', code: 'firstDayInPast' })
  if (!lastDay) problems.push({ field: 'lastDay', code: 'required' })
  else if (firstDay && lastDay < firstDay) problems.push({ field: 'lastDay', code: 'beforeFirstDay' })
  return problems
}
