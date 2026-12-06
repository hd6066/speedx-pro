import type { GpsStatus, SpeedSource } from './types'

/** Everything the dashboard shows. null = no real data available. Never filled with fake values. */
export interface LiveState {
  status: GpsStatus
  source: SpeedSource
  speedMs: number | null
  maxSpeedMs: number | null
  avgSpeedMs: number | null
  distanceM: number | null
  movingMs: number | null
  stoppedMs: number | null
  accuracyM: number | null
  altitudeM: number | null
  headingDeg: number | null
  latitude: number | null
  longitude: number | null
}

export const EMPTY_LIVE: LiveState = {
  status: 'idle',
  source: 'none',
  speedMs: null,
  maxSpeedMs: null,
  avgSpeedMs: null,
  distanceM: null,
  movingMs: null,
  stoppedMs: null,
  accuracyM: null,
  altitudeM: null,
  headingDeg: null,
  latitude: null,
  longitude: null,
}
