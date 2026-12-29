const longestWait = 1000

let pressedAt = 0
let presses = 0
const joinsOf = new Map<string, number>()

export function startPageClock() {
  pressedAt = Date.now()
  countPress()
}

export function countPress() {
  presses += 1
}

export function countJoinOf(queryHash: string) {
  joinsOf.set(queryHash, (joinsOf.get(queryHash) ?? 0) + 1)
}

export function countedPresses(queryHash: string): number {
  return presses + (joinsOf.get(queryHash) ?? 0)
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
