import type { ReactNode } from 'react'
import { type FrameKind, frameWidths, mainId } from '@/app/frame'
import { LegalFooter } from '@/app/LegalFooter'
import { cn } from '@/lib/utils'

export function PageBody({ kind, besideSidebar = false, children }: { kind: FrameKind; besideSidebar?: boolean; children: ReactNode }) {
  const width = frameWidths[kind]
  return (
    <div className="flex min-w-0 flex-1 flex-col">
      <div className="@container/page flex-1">
        <main
          id={mainId}
          data-column={kind === 'narrow' ? 'narrow' : undefined}
          className={cn('mx-auto flex flex-col gap-4 px-4 pb-12 outline-none', besideSidebar ? 'pt-4' : 'pt-2', width)}
        >
          {children}
        </main>
      </div>
      <LegalFooter width={width} />
    </div>
  )
}
