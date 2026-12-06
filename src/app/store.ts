// The signed-in user's status and the public config, shared by every screen (ProfileRepository and
// AppConfigRepository on Android).

import { useSyncExternalStore } from 'react'
import * as api from '../lib/api'

interface State {
  status: api.MyStatus | null
  config: api.AppConfig | null
}

let state: State = { status: null, config: null }
const listeners = new Set<() => void>()

function set(next: Partial<State>) {
  state = { ...state, ...next }
  listeners.forEach((l) => l())
}

const subscribe = (l: () => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

export const useStatus = () => useSyncExternalStore(subscribe, () => state.status)
export const useConfig = () => useSyncExternalStore(subscribe, () => state.config)
export const currentStatus = () => state.status

export async function refreshStatus(): Promise<api.MyStatus> {
  const status = await api.myStatus()
  set({ status })
  return status
}

export async function refreshConfig(): Promise<api.AppConfig> {
  const config = await api.appConfig()
  set({ config })
  return config
}

export async function refreshAll(): Promise<void> {
  await Promise.all([refreshStatus(), refreshConfig()])
}

/** Applies a new balance the server returned, without another round trip. */
export function applyRatingResult(balance: number, earned: number) {
  const s = state.status
  if (!s) return
  set({
    status: {
      ...s,
      balance,
      lifetime_earned: s.lifetime_earned + earned,
      rated_today: s.rated_today + (earned > 0 ? 1 : 0),
      ratings_total: s.ratings_total + 1,
    },
  })
}

export function clearStore() {
  set({ status: null, config: null })
}
