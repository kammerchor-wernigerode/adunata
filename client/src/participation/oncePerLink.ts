import { type ComponentType, createElement, useEffect, useRef } from 'react'
import { clearLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { useFragmentSecret } from '@/hooks/useFragmentSecret'

export function oncePerLink(Page: ComponentType<{ secret: string }>) {
  return function PageOfLink() {
    const [secret] = useFragmentSecret()
    const opened = useRef(secret)
    useEffect(() => {
      if (opened.current !== secret) clearLoadingAnnouncement()
      opened.current = secret
    }, [secret])
    return createElement(Page, { key: secret, secret })
  }
}
