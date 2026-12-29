import type { ReactNode } from 'react'
import { SkeletonLine } from '@/components/SkeletonLine'
import { cn } from '@/lib/utils'

const mostLines = ['first', 'second', 'third']

export function SkeletonWords({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div className={cn('relative w-fit max-w-full overflow-hidden', className)}>
      <span className="invisible">{children}</span>
      <div className="absolute inset-0">
        {mostLines.map((line) => (
          <SkeletonLine key={line} bar="w-full" />
        ))}
      </div>
    </div>
  )
}
