import { trimPathRight, useMatch } from '@tanstack/react-router'
import { useEffect, useId } from 'react'
import { create } from 'zustand'

type Standing = { what: 'page' | 'area' | 'failure'; path: string }

type Loading = {
  openedPath: string | undefined
  standing: ReadonlyMap<string, Standing>
  announcedOn: string | undefined
  pageSkeletonOn: string | undefined
}

const nothingLoads = { standing: new Map(), announcedOn: undefined, pageSkeletonOn: undefined }

const useLoading = create<Loading>()(() => ({ openedPath: undefined, ...nothingLoads }))

function announce(id: string, what: Standing['what'], path: string) {
  useLoading.setState(({ standing, announcedOn, pageSkeletonOn }) => ({
    standing: new Map(standing).set(id, { what, path }),
    announcedOn: what === 'failure' ? announcedOn : path,
    pageSkeletonOn: what === 'page' ? path : pageSkeletonOn,
  }))
}

function withdraw(id: string) {
  useLoading.setState(({ standing }) => ({ standing: new Map([...standing].filter(([other]) => other !== id)) }))
}

function usePathOfPage(): string {
  return useMatch({ strict: false, select: ({ pathname }) => trimPathRight(pathname) })
}

export function announceLoadingOf(pathname: string): void {
  useLoading.setState({ openedPath: trimPathRight(pathname) })
}

export function continueLoadingOn(pathname: string): void {
  useLoading.setState(({ standing, announcedOn }) => ({
    openedPath: pathname,
    standing: new Map([...standing].map(([id, { what }]) => [id, { what, path: pathname }])),
    announcedOn: announcedOn && pathname,
  }))
}

export function forgetLoadingOfLeftPage(): void {
  useLoading.setState(({ openedPath, announcedOn, pageSkeletonOn }) => ({
    announcedOn: announcedOn === openedPath ? announcedOn : undefined,
    pageSkeletonOn: pageSkeletonOn === openedPath ? pageSkeletonOn : undefined,
  }))
}

export function clearLoadingAnnouncement(): void {
  useLoading.setState(nothingLoads)
}

export function useClearedLoadingAnnouncement(): void {
  useEffect(clearLoadingAnnouncement, [])
}

export function usePageHadSkeleton(): boolean {
  const path = usePathOfPage()
  return useLoading(({ pageSkeletonOn }) => pageSkeletonOn === path)
}

export function useAnnouncedPageSkeleton(page: string): void {
  const path = usePathOfPage()

  useEffect(() => {
    announce(page, 'page', path)
    return () => withdraw(page)
  }, [page, path])
}

export function useAnnouncedArea(state: 'skeleton' | 'failed' | 'loaded'): void {
  const id = useId()
  const path = usePathOfPage()

  useEffect(() => {
    if (state === 'failed') announce(id, 'failure', path)
    if (state !== 'skeleton') return undefined
    announce(id, 'area', path)
    return () => withdraw(id)
  }, [id, state, path])

  useEffect(() => () => withdraw(id), [id])
}

export function useLoadingMessage(): string | undefined {
  return useLoading(({ openedPath, standing, announcedOn }) => {
    const all = [...standing.values()].filter(({ path }) => path === openedPath).map(({ what }) => what)
    if (all.includes('page')) return 'loading-page'
    if (all.includes('area')) return 'loading-part'
    return announcedOn !== undefined && announcedOn === openedPath && all.length === 0 ? 'loading-done' : undefined
  })
}
