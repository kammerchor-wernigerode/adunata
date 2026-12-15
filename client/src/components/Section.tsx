import type { ComponentProps } from 'react'
import { usePageWidth, type PageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

const edgeToEdge: Record<PageWidth, string> = {
  reading:
    '@max-reading/page:-mx-4 @max-reading/page:rounded-none @max-reading/page:border-x-0 @max-reading/page:[:is([data-slot=section],[data-slot=sections])+&]:-mt-2',
  listing:
    '@max-columns/page:-mx-4 @max-columns/page:rounded-none @max-columns/page:border-x-0 @max-columns/page:[:is([data-slot=section],[data-slot=sections])+&]:-mt-2',
}

const padding: Record<PageWidth, string> = {
  reading: 'p-5 @max-reading/page:p-4',
  listing: 'p-5 @max-columns/page:p-4',
}

type SectionProps = ComponentProps<'section'> & { padded?: boolean }

/** A block of a page on the surface colour. It is a card while the page is at least as wide as its reading width, or as wide as a list needs for columns on a listing page. Below that it runs from edge to edge of the screen, and a band of 0.5rem separates it from the section before it or from an element marked `data-slot="sections"` that ends with a section, such as a form of several cards. A list that brings its own rows leaves out the padding. */
export function Section({ padded = true, className, ...props }: SectionProps) {
  const width = usePageWidth()
  return (
    <section
      data-slot="section"
      className={cn('rounded-xl border border-border bg-card', padded && padding[width], edgeToEdge[width], className)}
      {...props}
    />
  )
}
