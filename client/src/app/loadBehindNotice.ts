import type { AnyRouter } from '@tanstack/react-router'

export async function loadBehindNotice(router: AnyRouter) {
  const { defaultPendingMs } = router.options
  const { pathname } = router.state.location
  const allowSkeletons = () => router.update({ ...router.options, defaultPendingMs })
  const unsubscribe = router.subscribe('onBeforeNavigate', ({ toLocation }) => {
    if (toLocation.pathname !== pathname) allowSkeletons()
  })
  for (const match of router.state.matches) match.invalid = false
  router.update({ ...router.options, defaultPendingMs: Infinity })
  try {
    await router.load()
  } finally {
    unsubscribe()
    allowSkeletons()
  }
}
