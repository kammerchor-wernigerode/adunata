const longestWait = 1000

let pressedAt = 0
let presses = 0

export function startPageClock() {
  pressedAt = Date.now()
  countPress()
}

export function countPress() {
  presses += 1
}

export function countedPresses(): number {
  return presses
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
  const seen = presses
  await new Promise((resolve) => setTimeout(resolve, pressedAt + longestWait - Date.now()))
  if (presses !== seen) await untilPageAppears()
}
