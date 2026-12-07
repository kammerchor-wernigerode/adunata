import { statuses } from './rows'
import type { Staffing } from './staffingCounts'

/** One box per invited member of a section in groups of five, in the order accepted, tentative, declined and pending. Screen readers skip it, because the sentence of the row carries the numbers. */
export function StaffingBoxes({ staffing }: { staffing: Staffing }) {
  const boxes = statuses.flatMap((status) => Array.from({ length: staffing[status] }, (_, number) => ({ id: `${status}-${number}`, status })))
  const groups = Array.from({ length: Math.ceil(boxes.length / 5) }, (_, index) => boxes.slice(index * 5, index * 5 + 5))
  return (
    <span aria-hidden="true" className="flex basis-full flex-wrap gap-x-1.5 gap-y-0.5">
      {groups.map((group) => (
        <span key={group[0]?.id} className="flex gap-0.5">
          {group.map(({ id, status }) => (
            <span key={id} data-slot="staffing-box" data-status={status} />
          ))}
        </span>
      ))}
    </span>
  )
}
