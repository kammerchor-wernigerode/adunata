let pressedAt = 0

export function startPageClock() {
  pressedAt = Date.now()
}

export function failedBeforePress({ state }: { state: { errorUpdatedAt: number } }): boolean {
  return state.errorUpdatedAt < pressedAt
}
