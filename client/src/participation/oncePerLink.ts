import { type ComponentType, createElement } from 'react'
import { useFragmentSecret } from '@/hooks/useFragmentSecret'

export function oncePerLink(Page: ComponentType<{ secret: string }>) {
  return function PageOfLink() {
    const [secret] = useFragmentSecret()
    return createElement(Page, { key: secret, secret })
  }
}
