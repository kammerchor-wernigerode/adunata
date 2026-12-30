import type { ReactNode } from 'react'
import { Breadcrumbs } from '@/app/Breadcrumbs'
import { type FrameKind, frameWidths } from '@/app/frame'
import { LegalFooter } from '@/app/LegalFooter'
import { mainId } from '@/lib/mainArea'
import { cn } from '@/lib/utils'

export function PageBody({ kind, besideSidebar = false, children }: { kind: FrameKind; besideSidebar?: boolean; children: ReactNode }) {
  const width = frameWidths[kind]
  return (
    <div className={cn('flex min-w-0 flex-1 flex-col two-lists:[--container-frame:var(--container-frame-of-lists)]', besideSidebar && 'max-w-frame')}>
      <div className={cn('@container/page flex-1', besideSidebar && 'pt-4')}>
        {kind === 'organizer' && (
          <div data-slot="breadcrumbs-row" className={cn('mx-auto flex min-h-11 items-center px-4 py-1 @max-reading/page:py-0', width)}>
            <Breadcrumbs />
          </div>
        )}
        <main
          id={mainId}
          data-column={kind === 'narrow' ? 'narrow' : undefined}
          className={cn('mx-auto flex flex-col gap-4 px-4 pb-12 outline-none', kind === 'narrow' && 'pt-2', width)}
        >
          {children}
        </main>
      </div>
      <LegalFooter width={width} />
    </div>
  )
}
