import { msToSpeed, metresToDistance, type SpeedUnit, type DistanceUnit } from './units'
import type { GpsStatus, SpeedSource } from '../gps/types'

export const NO_VALUE = '--'

export function fmtSpeed(ms: number | null, unit: SpeedUnit, digits = 0): string {
  return ms === null ? NO_VALUE : msToSpeed(ms, unit).toFixed(digits)
}

export function fmtDistance(m: number | null, unit: DistanceUnit): string {
  return m === null ? NO_VALUE : metresToDistance(m, unit).toFixed(2)
}

export function fmtDuration(ms: number | null): string {
  if (ms === null) return NO_VALUE
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => String(n).padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
export function fmtHeading(deg: number | null): string {
  if (deg === null || Number.isNaN(deg)) return NO_VALUE
  const idx = Math.round((((deg % 360) + 360) % 360) / 45) % 8
  return `${DIRS[idx]} ${Math.round(deg)}°`
}

export function statusText(s: GpsStatus): string {
  switch (s) {
    case 'idle': return 'GPS off'
    case 'requesting-permission': return 'Permission pending'
    case 'permission-denied': return 'Permission denied'
    case 'services-disabled': return 'Location services off'
    case 'searching': return 'Searching for GPS'
    case 'active': return 'GPS locked'
    case 'signal-lost': return 'Signal lost'
    case 'low-accuracy': return 'Low accuracy'
  }
}

export function sourceText(s: SpeedSource): string {
  return s === 'gps' ? 'GPS SPEED' : s === 'estimated' ? 'ESTIMATED' : 'NO DATA'
}
