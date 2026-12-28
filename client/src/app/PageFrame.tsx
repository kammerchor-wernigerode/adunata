import type { ReactNode } from 'react'
import { FrameContext, type FrameKind, frameWidths } from '@/app/frame'
import { LegalFooter } from '@/app/LegalFooter'
import { PageHeader } from '@/app/PageHeader'
import { cn } from '@/lib/utils'

export function PageFrame({ kind, children }: { kind: FrameKind; children: ReactNode }) {
  const width = frameWidths[kind]
  return (
    <FrameContext value={kind}>
      <div className="flex min-h-screen flex-col">
        <PageHeader width={width} />
        <div className="@container/page flex-1">
          <main data-column={kind === 'narrow' ? 'narrow' : undefined} className={cn('mx-auto flex flex-col gap-4 px-4 pt-2 pb-12', width)}>
            {children}
          </main>
        </div>
        <LegalFooter width={width} />
      </div>
    </FrameContext>
  )
}
