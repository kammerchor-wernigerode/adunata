import { type ReactNode, useEffect, useState } from 'react'

export function AlertRegion({ className, children }: { className: string; children: ReactNode }) {
  const [stands, setStands] = useState(false)

  useEffect(() => {
    const later = setTimeout(() => setStands(true))
    return () => clearTimeout(later)
  }, [])

  return (
    <div role="alert" className={className}>
      {stands && children}
    </div>
  )
}
