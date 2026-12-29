const longestWait = 1000

let pressedAt = 0

export function startPageClock() {
  pressedAt = Date.now()
}

export function failedBeforePress({ state }: { state: { errorUpdatedAt: number } }): boolean {
  return state.errorUpdatedAt < pressedAt
}

export function untilPageAppears(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, pressedAt + longestWait - Date.now()))
}
