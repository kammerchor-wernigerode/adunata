import type { ComponentProps } from 'react'
import { edgeToEdgeClasses, usePageWidth } from '@/hooks/usePageWidth'
import { cn } from '@/lib/utils'

type SectionProps = ComponentProps<'section'> & { padded?: boolean; endedByBar?: boolean }

/** A block of a page on the surface colour. It is a card while the page is at least as wide as its reading width, or as wide as a list needs for columns on a listing page. Below that it runs from edge to edge of the screen, and a band of 0.5rem separates it from the section before it or from an element marked `data-slot="sections"` whose last child reads as a card, such as a form that ends with a bar attached to its last card. A list that brings its own rows leaves out the padding. A card `endedByBar` has no bottom edge and no rounded bottom corners, because the `detached` `ActionBar` after it brings them. */
export function Section({ padded = true, endedByBar = false, className, ...props }: SectionProps) {
  const classes = edgeToEdgeClasses[usePageWidth()]
  return (
    <section
      data-slot="section"
      className={cn('rounded-xl border border-border bg-card', padded && classes.sectionPadding, classes.section, endedByBar && 'rounded-b-none border-b-0', className)}
      {...props}
    />
  )
}
