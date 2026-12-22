import { useSyncExternalStore } from 'react'

/** Small app-wide UI state that is not saved: is the full-screen HUD open? */
let hudOpen = false
const listeners = new Set<() => void>()

const subscribe = (l: () => void): (() => void) => {
  listeners.add(l)
  return () => listeners.delete(l)
}

function set(v: boolean): void {
  if (hudOpen === v) return
  hudOpen = v
  listeners.forEach((l) => l())
}

export const openHud = () => set(true)
export const closeHud = () => set(false)
export const useHudOpen = (): boolean => useSyncExternalStore(subscribe, () => hudOpen)
