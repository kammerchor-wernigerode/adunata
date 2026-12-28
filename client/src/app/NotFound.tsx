import { useOrganizer } from '@/access/useOrganizer'
import { useFrame } from '@/app/frame'
import { PageFrame } from '@/app/PageFrame'

export function NotFound() {
  const frame = useFrame()
  const organizer = useOrganizer()
  const text = <p>Not Found</p>
  if (frame) return text
  if (organizer === undefined) return null
  return <PageFrame kind={organizer ? 'organizer' : 'narrow'}>{text}</PageFrame>
}
