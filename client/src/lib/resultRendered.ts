import { notifyManager } from '@tanstack/react-query'

export function resultRendered() {
  return new Promise<void>((resolve) => notifyManager.schedule(resolve))
}
