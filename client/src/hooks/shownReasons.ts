import { useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { create } from 'zustand'
import { markRecordsStale, type RecordKind } from '@/lib/missingRecords'

const useReasons = create<{ shown: RecordKind[] }>(() => ({ shown: [] }))

export function useRecordGone(record: RecordKind | undefined): void {
  const queryClient = useQueryClient()
  useEffect(() => {
    if (record) markRecordsStale(queryClient)
  }, [record, queryClient])
}

export function useReasonShown(record: RecordKind | undefined): void {
  useRecordGone(record)
  useEffect(() => {
    if (!record) return undefined
    useReasons.setState(({ shown }) => ({ shown: [...shown, record] }))
    return () => useReasons.setState(({ shown }) => ({ shown: shown.toSpliced(shown.indexOf(record), 1) }))
  }, [record])
}

export function useShowsReason(record: RecordKind): boolean {
  return useReasons(({ shown }) => shown.includes(record))
}
