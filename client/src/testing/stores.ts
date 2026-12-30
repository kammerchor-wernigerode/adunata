import type { StoreApi } from 'zustand'
import type { PersistStorage } from 'zustand/middleware'
import { usePageAfterSignIn } from '@/access/pageAfterSignIn'
import { noteSessionEnd } from '@/access/sessionEnd'
import { useActions } from '@/hooks/actionStore'
import { clearLoadingAnnouncement } from '@/hooks/loadingAnnouncement'
import { useSkeletonShape } from '@/hooks/skeletonShape'
import { useSentInvitations } from '@/participation/invite/sentInvitations'
import { useStoredChoices } from '@/participation/invite/storedChoices'
import { useSends } from '@/participation/invite/useInvitationSend'
import { resetOverviewView } from '@/participation/overviewStore'
import { resetMemberList } from '@/roster/memberListStore'
import { useStaffing } from '@/routes/_organizer/gatherings/$gatheringId/-components/staffingStorage'
import { useOrder } from '@/routes/_organizer/gatherings/-components/orderStore'
import { pastProjectYears, pastYears, withoutProjectYears } from '@/routes/_organizer/gatherings/-components/pastYearsStorage'
import { useLineUpGroups } from '@/routes/_organizer/projects/-components/lineUpStorage'

type PersistedStore<State> = StoreApi<State> & {
  persist: {
    getOptions: () => { storage?: PersistStorage<State> }
    setOptions: (options: { storage?: PersistStorage<State> }) => void
    rehydrate: () => Promise<void> | void
  }
}

const emptyStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} }

function reload<State>(store: PersistedStore<State>) {
  const { storage } = store.persist.getOptions()
  store.persist.setOptions({ storage: emptyStorage })
  store.setState(store.getInitialState(), true)
  store.persist.setOptions({ storage })
  void store.persist.rehydrate()
}

export function reloadStores() {
  reload(useOrder)
  reload(useSkeletonShape)
  clearLoadingAnnouncement()
  reload(pastYears)
  reload(withoutProjectYears)
  reload(pastProjectYears)
  reload(useStaffing)
  reload(useLineUpGroups)
  reload(useSentInvitations)
  reload(useStoredChoices)
  reload(usePageAfterSignIn)
  noteSessionEnd(undefined)
  useActions.setState(useActions.getInitialState(), true)
  useSends.setState(useSends.getInitialState(), true)
  resetMemberList()
  resetOverviewView()
}
