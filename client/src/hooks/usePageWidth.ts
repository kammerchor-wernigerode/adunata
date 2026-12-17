import { useMatches } from '@tanstack/react-router'

/** The reading width serves pages that people read or fill in, the listing width pages with a list. */
export type PageWidth = 'reading' | 'listing'

/** The maximum width of header, content and footer for each page width. Each includes the gutter. */
export const pageWidths: Record<PageWidth, string> = { reading: 'max-w-reading', listing: 'max-w-listing' }

/** The classes per page width that follow its breakpoint, below which a section runs from edge to edge of the screen. Each is a whole literal string, because Tailwind reads them from the source. */
export const edgeToEdgeClasses: Record<PageWidth, { section: string; sectionPadding: string; actionBar: string; detachedActionBar: string; foldTriggerSides: string }> = {
  reading: {
    section:
      '@max-reading/page:-mx-4 @max-reading/page:rounded-none @max-reading/page:border-x-0 @max-reading/page:[:is([data-slot=section],[data-slot=sections])+&]:-mt-2',
    sectionPadding: 'p-5 @max-reading/page:p-4',
    actionBar: '@max-reading/page:-mx-4 @max-reading/page:-mb-4 @max-reading/page:rounded-none @max-reading/page:px-4',
    detachedActionBar: '@max-reading/page:rounded-none @max-reading/page:border-x-0 @max-reading/page:-mx-4 @max-reading/page:px-4',
    foldTriggerSides: 'border-x-0 border-border @max-reading/page:border-x',
  },
  listing: {
    section:
      '@max-columns/page:-mx-4 @max-columns/page:rounded-none @max-columns/page:border-x-0 @max-columns/page:[:is([data-slot=section],[data-slot=sections])+&]:-mt-2',
    sectionPadding: 'p-5 @max-columns/page:p-4',
    actionBar: '@max-columns/page:-mx-4 @max-columns/page:-mb-4 @max-columns/page:rounded-none @max-columns/page:px-4',
    detachedActionBar: '@max-columns/page:rounded-none @max-columns/page:border-x-0 @max-columns/page:-mx-4 @max-columns/page:px-4',
    foldTriggerSides: 'border-x-0 border-border @max-columns/page:border-x',
  },
}

export const foldTriggerClasses = {
  heading: 'rounded-[inherit]',
  trigger: 'rounded-[inherit] aria-expanded:rounded-b-none focus-visible:-outline-offset-4',
}

/** The width that the deepest route of the current page states in its `staticData`, or the listing width. */
export function usePageWidth(): PageWidth {
  return useMatches({
    select: (matches) => matches.findLast((match) => match.staticData.width)?.staticData.width ?? 'listing',
  })
}
