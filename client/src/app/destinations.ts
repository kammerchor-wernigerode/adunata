export const destinations = [
  { to: '/gatherings', text: 'nav-gatherings', paths: ['/gatherings', '/projects'] },
  { to: '/members', text: 'nav-members', paths: ['/members'] },
  { to: '/settings', text: 'nav-settings', paths: ['/settings'] },
] as const

export function currentDestination(pathname: string) {
  return destinations.find(({ paths }) => paths.some((path) => pathname === path || pathname.startsWith(`${path}/`)))
}
