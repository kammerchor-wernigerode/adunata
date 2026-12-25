import { LockIcon } from 'lucide-react'
import type { ComponentProps } from 'react'
import { Button } from '@/components/ui/button'

export function LockButton({ describedBy, ...props }: ComponentProps<typeof Button> & { describedBy?: string }) {
  return (
    <Button {...props} type="button" variant="ghost" aria-describedby={describedBy}>
      <LockIcon aria-hidden="true" />
    </Button>
  )
}
