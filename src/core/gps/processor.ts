import type { GpsFix, SpeedSource } from './types'

/** Tunable limits. Kept in one place so Phase 9 diagnostics can show/adjust them. */
export const GPS_CONFIG = {
  MAX_ACCURACY_M: 50,     // fixes worse than this are not used for speed/distance
  STATIONARY_MS: 0.8,     // below ~2.9 km/h we treat the vehicle as stopped (kills GPS drift)
  MAX_SPEED_MS: 140,      // ~504 km/h, anything above is a bad fix
  MAX_ACCEL_MS2: 15,      // ~1.5 g, a bigger jump between fixes is treated as an outlier
  MAX_REJECTS: 3,         // after this many outliers in a row, accept the new reading again
  MAX_GAP_MS: 5000,       // gaps longer than this are not counted as moving/stopped time
} as const

export function haversineM(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371008.8
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
}

export function isValidFix(f: GpsFix): boolean {
  return (
    Number.isFinite(f.lat) && Number.isFinite(f.lng) &&
    Math.abs(f.lat) <= 90 && Math.abs(f.lng) <= 180 &&
    !(f.lat === 0 && f.lng === 0) &&
    Number.isFinite(f.accuracy) && f.accuracy >= 0 &&
    Number.isFinite(f.timestamp)
  )
}

export type FixResult =
  | { kind: 'ok'; speedMs: number; source: SpeedSource; moving: boolean; dtMs: number; distM: number }
  | { kind: 'first'; source: SpeedSource; speedMs: number | null; moving: boolean; dtMs: number; distM: number }
  | { kind: 'invalid' | 'low-accuracy' | 'duplicate' | 'outlier' }

export interface SessionStats {
  maxSpeedMs: number
  distanceM: number
  movingMs: number
  stoppedMs: number
  avgSpeedMs: number | null
  accepted: number
}

/** Pure speed/distance logic (no Capacitor, no timers) so it can be tested on its own. */
export class GpsProcessor {
  private prev: GpsFix | null = null
  private prevSpeed: number | null = null
  private rejects = 0
  private s = { maxSpeedMs: 0, distanceM: 0, movingMs: 0, stoppedMs: 0, accepted: 0 }

  reset(): void {
    this.prev = null
    this.prevSpeed = null
    this.rejects = 0
    this.s = { maxSpeedMs: 0, distanceM: 0, movingMs: 0, stoppedMs: 0, accepted: 0 }
  }

  /** Load totals saved earlier (used when a trip is recovered after an app restart). */
  restore(s: Pick<SessionStats, 'maxSpeedMs' | 'distanceM' | 'movingMs' | 'stoppedMs' | 'accepted'>): void {
    this.reset()
    this.s = { maxSpeedMs: s.maxSpeedMs, distanceM: s.distanceM, movingMs: s.movingMs, stoppedMs: s.stoppedMs, accepted: s.accepted }
  }

  /** Forget the previous fix (e.g. after signal loss) without clearing session totals. */
  breakContinuity(): void {
    this.prev = null
    this.prevSpeed = null
    this.rejects = 0
  }

  stats(): SessionStats {
    const { movingMs, distanceM } = this.s
    return { ...this.s, avgSpeedMs: movingMs > 0 ? distanceM / (movingMs / 1000) : null }
  }

  process(fix: GpsFix): FixResult {
    const C = GPS_CONFIG
    if (!isValidFix(fix)) return { kind: 'invalid' }
    if (fix.accuracy > C.MAX_ACCURACY_M) return { kind: 'low-accuracy' }

    const prev = this.prev
    const gpsSpeed =
      fix.rawSpeed != null && Number.isFinite(fix.rawSpeed) && fix.rawSpeed >= 0 && fix.rawSpeed <= C.MAX_SPEED_MS
        ? fix.rawSpeed
        : null

    if (!prev) {
      this.prev = fix
      this.prevSpeed = gpsSpeed
      this.s.accepted++
      const moving = gpsSpeed != null && gpsSpeed >= C.STATIONARY_MS
      return { kind: 'first', source: gpsSpeed != null ? 'gps' : 'none', speedMs: gpsSpeed == null ? null : moving ? gpsSpeed : 0, moving, dtMs: 0, distM: 0 }
    }

    const dt = (fix.timestamp - prev.timestamp) / 1000
    if (dt <= 0) return { kind: 'duplicate' }

    const segM = haversineM(prev.lat, prev.lng, fix.lat, fix.lng)
    let speed: number
    let source: SpeedSource
    if (gpsSpeed != null) {
      speed = gpsSpeed
      source = 'gps'
    } else {
      // Fallback: distance / time. Ignore movement that is within GPS noise.
      const noise = Math.max(3, fix.accuracy, prev.accuracy)
      speed = segM < noise ? 0 : segM / dt
      source = 'estimated'
      if (speed > C.MAX_SPEED_MS) return { kind: 'outlier' }
    }

    if (this.prevSpeed != null && dt * 1000 <= C.MAX_GAP_MS) {
      const accel = Math.abs(speed - this.prevSpeed) / dt
      if (accel > C.MAX_ACCEL_MS2 && this.rejects < C.MAX_REJECTS) {
        this.rejects++
        return { kind: 'outlier' }
      }
    }
    this.rejects = 0

    const moving = speed >= C.STATIONARY_MS
    if (!moving) speed = 0

    let dtMs = 0
    let distM = 0
    if (dt * 1000 <= C.MAX_GAP_MS) {
      dtMs = dt * 1000
      if (moving) {
        const inc = source === 'gps' ? speed * dt : segM
        distM = Math.min(inc, C.MAX_SPEED_MS * dt)
        this.s.movingMs += dtMs
        this.s.distanceM += distM
        if (speed > this.s.maxSpeedMs) this.s.maxSpeedMs = speed
      } else {
        this.s.stoppedMs += dtMs
      }
    }

    this.prev = fix
    this.prevSpeed = speed
    this.s.accepted++
    return { kind: 'ok', speedMs: speed, source, moving, dtMs, distM }
  }
}
