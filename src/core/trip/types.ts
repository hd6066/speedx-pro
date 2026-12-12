export type TripState = 'idle' | 'running' | 'paused' | 'finished'
export type PauseReason = 'manual' | 'auto'
export type VehicleProfile = 'bike' | 'car'

export interface RoutePoint {
  lat: number
  lng: number
  t: number          // epoch ms
  speedMs: number    // m/s at this point
}

export interface Trip {
  id?: number
  profile: VehicleProfile
  startedAt: number
  endedAt: number
  distanceM: number
  movingMs: number
  stoppedMs: number
  pausedMs: number
  /** time spent above the alert threshold (missing on trips saved before Phase 8) */
  overspeedMs?: number
  maxSpeedMs: number
  avgSpeedMs: number   // distance / moving time (0 if never moved)
  route: RoutePoint[]
}
