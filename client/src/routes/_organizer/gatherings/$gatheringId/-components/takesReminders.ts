import type { Gathering } from '@/api/generated/model'

export function takesReminders({ cancelled, begun, deadlinePassed }: Gathering): boolean {
  return !cancelled && !begun && !deadlinePassed
}
