export const longestWait = 1000

let pressedAt = 0

export function startPageClock() {
  pressedAt = Date.now()
}

export function timeOfPress(): number {
  return pressedAt
}

export function pageClockRuns(): boolean {
  return Date.now() < pressedAt + longestWait
}

export function failedBeforePress({ state }: { state: { errorUpdatedAt: number } }): boolean {
  return state.errorUpdatedAt < pressedAt
}

export async function untilPageAppears(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, pressedAt + longestWait - Date.now()))
  if (pageClockRuns()) await untilPageAppears()
}
