import { CreateGatheringBody } from '@/api/generated/api.zod'
import type { Gathering } from '@/api/generated/model'
import { deadlineProblem } from './deadline'
import { gatheringProblems } from './gatheringProblems'

export function gatheringSchema(today: string, gathering: Gathering | undefined) {
  return CreateGatheringBody.superRefine((values, context) => {
    const problems = gatheringProblems(values, today, gathering?.firstDay)
    const code = deadlineProblem(values.responseDeadlineDays ?? null, values.firstDay, today, gathering?.lastDayToAnswer)
    if (code) problems.push({ field: 'responseDeadlineDays', code })
    for (const problem of problems) context.addIssue({ code: 'custom', path: [problem.field], message: problem.code })
  })
}
