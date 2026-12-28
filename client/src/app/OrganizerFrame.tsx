import type { ReactNode } from 'react'
import { EnsembleName } from '@/app/EnsembleName'
import { blockWidth, wideFormFrom } from '@/app/frame'
import { OrganizerMenu } from '@/app/OrganizerMenu'
import { OrganizerSidebar } from '@/app/OrganizerSidebar'
import { SkipLink } from '@/app/SkipLink'
import { useSignOut } from '@/app/useSignOut'
import { useWidthInRem } from '@/hooks/useWidthInRem'
import { cn } from '@/lib/utils'

export function OrganizerFrame({ children }: { children: (wide: boolean) => ReactNode }) {
  const [measure, width] = useWidthInRem()
  const signOut = useSignOut()
  const wide = width >= wideFormFrom
  return (
    <div ref={measure}>
      <div className={cn('min-h-dvh', wide ? 'grid grid-cols-[var(--container-sidebar)_minmax(0,1fr)] pl-[max(0px,calc((100%-var(--container-block))/2))]' : 'flex flex-col')}>
        <SkipLink />
        {wide ? (
          <OrganizerSidebar signOut={signOut} awayFromEdge={width > blockWidth} />
        ) : (
          <header className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 pt-3 pb-1">
            <OrganizerMenu signOut={signOut} />
            <EnsembleName className="max-w-full flex-[1_1_8rem]" />
          </header>
        )}
        <div className={cn('flex min-w-0 flex-1 flex-col', wide && '@container/room')}>{children(wide)}</div>
      </div>
    </div>
  )
}
