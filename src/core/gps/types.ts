/** Where a speed value came from. The UI must always show this honestly. */
export type SpeedSource = 'gps' | 'estimated' | 'none'

export type GpsStatus =
  | 'idle'
  | 'requesting-permission'
  | 'permission-denied'
  | 'services-disabled'
  | 'searching'
  | 'active'
  | 'signal-lost'
  | 'low-accuracy'

export interface GpsFix {
  lat: number
  lng: number
  accuracy: number          // metres
  altitude: number | null   // metres
  heading: number | null    // degrees
  rawSpeed: number | null   // m/s as reported by the GPS chip
  timestamp: number         // epoch ms
}

export interface SpeedReading {
  speedMs: number           // m/s
  source: SpeedSource
}
