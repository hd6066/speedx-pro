export type TripState = 'idle' | 'running' | 'paused' | 'finished'

export interface RoutePoint {
  lat: number
  lng: number
  t: number
  speedMs: number
}

export interface Trip {
  id?: number
  profile: VehicleProfile
  startedAt: number
  endedAt: number
  distanceM: number
  movingMs: number
  stoppedMs: number
  maxSpeedMs: number
  avgSpeedMs: number
  route: RoutePoint[]
}

export type VehicleProfile = 'bike' | 'car'
