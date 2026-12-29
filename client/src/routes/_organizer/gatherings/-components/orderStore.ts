import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { browserStorage, followOtherTabs } from '@/lib/browserStorage'

export type Order = 'project' | 'date'

type OrderState = { order: Order }

function parseOrder(text: string): OrderState | undefined {
  return text === 'project' || text === 'date' ? { order: text } : undefined
}

export const useOrder = create<OrderState>()(
  persist((): OrderState => ({ order: 'project' }), {
    name: 'adunata.gathering-order',
    storage: browserStorage(() => localStorage, { parse: parseOrder, format: ({ order }) => order }),
  }),
)

followOtherTabs(useOrder)

export function chooseOrder(order: Order): void {
  useOrder.setState({ order })
}
