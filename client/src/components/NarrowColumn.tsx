import type { ReactNode } from 'react'

export function NarrowColumn({ hidden, children }: { hidden?: boolean; children: ReactNode }) {
  return (
    <div data-column="narrow" hidden={hidden} className="flex max-w-reading flex-col gap-4 two-cards:max-w-none">
      {children}
    </div>
  )
}
