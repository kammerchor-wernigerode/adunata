import { useEffect, useId } from 'react'
import { create } from 'zustand'

type Standing = 'page' | 'area' | 'failure'

type Loading = {
  standing: ReadonlyMap<string, Standing>
  announced: boolean
  pageHadSkeleton: boolean
}

const nothingLoads: Loading = { standing: new Map(), announced: false, pageHadSkeleton: false }

const useLoading = create<Loading>()(() => nothingLoads)

function announce(id: string, what: Standing) {
  useLoading.setState(({ standing, announced, pageHadSkeleton }) => ({
    standing: new Map(standing).set(id, what),
    announced: announced || what !== 'failure',
    pageHadSkeleton: pageHadSkeleton || what === 'page',
  }))
}

function withdraw(id: string) {
  useLoading.setState(({ standing }) => ({ standing: new Map([...standing].filter(([other]) => other !== id)) }))
}

export function clearLoadingAnnouncement(): void {
  useLoading.setState(nothingLoads)
}

export function useClearedLoadingAnnouncement(): void {
  useEffect(clearLoadingAnnouncement, [])
}

export function usePageHadSkeleton(): boolean {
  return useLoading((state) => state.pageHadSkeleton)
}

export function useAnnouncedPageSkeleton(page: string): void {
  useEffect(() => {
    announce(page, 'page')
    return () => withdraw(page)
  }, [page])
}

export function useAnnouncedArea(state: 'skeleton' | 'failed' | 'loaded'): void {
  const id = useId()

  useEffect(() => {
    if (state === 'failed') announce(id, 'failure')
    if (state !== 'skeleton') return undefined
    announce(id, 'area')
    return () => withdraw(id)
  }, [id, state])

  useEffect(() => () => withdraw(id), [id])
}

export function useLoadingMessage(): string | undefined {
  return useLoading(({ standing, announced }) => {
    const all = [...standing.values()]
    if (all.includes('page')) return 'loading-page'
    if (all.includes('area')) return 'loading-part'
    return announced && all.length === 0 ? 'loading-done' : undefined
  })
}
