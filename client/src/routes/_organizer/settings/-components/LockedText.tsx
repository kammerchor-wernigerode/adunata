import type { ComponentProps } from 'react'
import { Textarea } from '@/components/ui/textarea'

export function LockedText(props: ComponentProps<typeof Textarea>) {
  return <Textarea {...props} disabled rows={1} className="min-h-11 resize-none" />
}
