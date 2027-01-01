export const longestWait = 1000

let pressedAt = 0

export function startPageClock() {
  pressedAt = Date.now()
}

export function timeOfPress(): number {
  return pressedAt
}

export function pageClockRuns(): boolean {
  const sincePress = Date.now() - pressedAt
  return sincePress >= 0 && sincePress < longestWait
}

export function failedBeforePress({ state }: { state: { errorUpdatedAt: number } }): boolean {
  return state.errorUpdatedAt < pressedAt
}

export async function untilPageAppears(): Promise<void> {
  if (!pageClockRuns()) return
  await new Promise((resolve) => setTimeout(resolve, pressedAt + longestWait - Date.now()))
  await untilPageAppears()
}
