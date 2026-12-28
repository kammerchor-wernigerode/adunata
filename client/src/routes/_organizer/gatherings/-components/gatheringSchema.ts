import { z } from 'zod'
import { CreateGatheringBody } from '@/api/generated/api.zod'
import type { Gathering } from '@/api/generated/model'
import { dayOf } from '@/lib/dayOrTime'
import { deadlineProblem } from './deadline'
import { gatheringProblems, type GatheringProblem } from './gatheringProblems'
import type { TimesOnDays } from './gatheringValues'

const text = z.string()
const daysAndTimes = { firstDay: text, startTime: text, startZone: text, lastDay: text, endTime: text, endZone: text }

export function gatheringSchema(today: string, gathering: Gathering | undefined, timeProblems: (values: TimesOnDays) => GatheringProblem[]) {
  return CreateGatheringBody.omit({ start: true, end: true })
    .extend({ ...daysAndTimes, projectIds: z.array(z.number()) })
    .superRefine((values, context) => {
      const problems = [...gatheringProblems(values, today, gathering && dayOf(gathering.start)), ...timeProblems(values)]
      const code = deadlineProblem(values.responseDeadlineDays ?? null, values.firstDay, today, gathering?.lastDayToAnswer)
      if (code) problems.push({ field: 'responseDeadlineDays', code })
      for (const problem of problems) context.addIssue({ code: 'custom', path: [problem.field], message: problem.code })
    })
}
