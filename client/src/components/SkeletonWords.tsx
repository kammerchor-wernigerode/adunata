import type { ComponentProps } from 'react'
import { SkeletonLine } from '@/components/SkeletonLine'
import { cn } from '@/lib/utils'

const usualLines = 3

export function SkeletonWords({ mostLines = usualLines, className, children, ...props }: ComponentProps<'div'> & { mostLines?: number }) {
  return (
    <div className={cn('relative w-fit max-w-full overflow-hidden', className)} {...props}>
      <span className="invisible">{children}</span>
      <div className="absolute inset-0">
        {Array.from({ length: mostLines }, (_, line) => (
          <SkeletonLine key={line} bar="w-full" />
        ))}
      </div>
    </div>
  )
}
