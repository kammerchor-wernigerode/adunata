import { useMatches } from '@tanstack/react-router'

/** The reading width serves pages that people read or fill in, the listing width pages with a list. */
export type PageWidth = 'reading' | 'listing'

/** The maximum width of header, content and footer for each page width. Each includes the gutter. */
export const pageWidths: Record<PageWidth, string> = { reading: 'max-w-reading', listing: 'max-w-listing' }

/** The width that the deepest route of the current page states in its `staticData`, or the listing width. */
export function usePageWidth(): PageWidth {
  return useMatches({
    select: (matches) => matches.findLast((match) => match.staticData.width)?.staticData.width ?? 'listing',
  })
}
