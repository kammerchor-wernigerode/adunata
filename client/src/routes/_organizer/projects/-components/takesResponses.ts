import type { ProjectGatherings } from '@/api/generated/model'

/** Whether a gathering of the project takes responses: it is neither cancelled nor begun and its deadline has not passed. Only then can organizers invite members to the project. */
export function takesResponses(gatherings: ProjectGatherings): boolean {
  return gatherings.upcoming.some(({ gathering }) => !gathering.begun && !gathering.deadlinePassed)
}
