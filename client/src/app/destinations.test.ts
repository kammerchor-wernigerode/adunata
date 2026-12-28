import { describe, expect, it } from 'vitest'
import { currentDestination } from '@/app/destinations'

describe('current destination', () => {
  it.each([
    ['/gatherings', '/gatherings'],
    ['/projects/7/members/2', '/gatherings'],
    ['/members/new', '/members'],
    ['/settings/sections/new', '/settings'],
  ])('of %s is %s', (pathname, destination) => {
    expect(currentDestination(pathname)?.to).toBe(destination)
  })

  it.each(['/no/such/page', '/membership'])('is missing on the unknown address %s', (pathname) => {
    expect(currentDestination(pathname)).toBeUndefined()
  })
})
