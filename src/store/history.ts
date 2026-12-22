import { useSyncExternalStore } from 'react'
import { gpsEngine } from '../core/gps/engine'
import { SpeedHistory, type SpeedPoint } from '../core/gps/history'

class HistoryStore {
  private h = new SpeedHistory()
  private view: SpeedPoint[] = []
  private listeners = new Set<() => void>()

  constructor() {
    gpsEngine.onSample((s) => {
      this.h.add(s.t, s.speedMs)
      this.view = this.h.points().slice()
      this.listeners.forEach((l) => l())
    })
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  getView = (): SpeedPoint[] => this.view
}

export const historyStore = new HistoryStore()

export function useSpeedHistory(): SpeedPoint[] {
  return useSyncExternalStore(historyStore.subscribe, historyStore.getView)
}
