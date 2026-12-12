import { useSyncExternalStore } from 'react'
import { gpsEngine } from '../core/gps/engine'
import type { LiveState } from '../core/gps/live'
import { alertController } from './alerts'

export function useLiveState(): LiveState {
  return useSyncExternalStore(gpsEngine.subscribe, gpsEngine.getState)
}

export const startGps = () => gpsEngine.start()
export const stopGps = () => gpsEngine.stop()
export const resetSession = () => {
  gpsEngine.resetSession()
  alertController.resetTotals()
}
