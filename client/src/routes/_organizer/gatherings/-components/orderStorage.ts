/** The order of the gathering list. */
export type Order = 'project' | 'date'

const orderKey = 'adunata.gathering-order'

/** The remembered order, "By project" unless the device remembers "By date". */
export function readOrder(): Order {
  try {
    return localStorage.getItem(orderKey) === 'date' ? 'date' : 'project'
  } catch {
    return 'project'
  }
}

export function storeOrder(order: Order): void {
  try {
    localStorage.setItem(orderKey, order)
  } catch {
    // The order then lasts only until the page reloads.
  }
}
