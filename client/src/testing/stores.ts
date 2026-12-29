import type { StoreApi, UseBoundStore } from 'zustand'
import type { PersistStorage } from 'zustand/middleware'
import { resetOverviewView } from '@/participation/overviewStore'
import { resetMemberList } from '@/roster/memberListStore'
import { useOrder } from '@/routes/_organizer/gatherings/-components/orderStore'

type PersistedStore<State> = UseBoundStore<StoreApi<State>> & {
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
  resetMemberList()
  resetOverviewView()
}
