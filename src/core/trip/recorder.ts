import type { PauseReason, RoutePoint, Trip, TripState, VehicleProfile } from './types'
import { haversineM } from '../gps/processor.ts'

export const TRIP_CONFIG = {
  AUTO_PAUSE_AFTER_MS: 10_000, // continuous stop before auto-pause
  ROUTE_MIN_MOVE_M: 8,         // add a route point after moving this far...
  ROUTE_MAX_GAP_MS: 10_000,    // ...or after this much time
} as const

/** One accepted GPS fix, as produced by the GPS engine. */
export interface TripSample {
  t: number          // fix timestamp (epoch ms)
  lat: number
  lng: number
  speedMs: number
  moving: boolean
  dtMs: number       // time since previous fix that counts (0 after a gap)
  distM: number      // distance to add (0 when stopped)
  over?: boolean     // above the speed-alert threshold
}

export interface TripSnapshot {
  state: TripState
  pauseReason: PauseReason | null
  profile: VehicleProfile
  startedAt: number
  endedAt: number | null
  distanceM: number
  movingMs: number
  stoppedMs: number
  pausedMs: number
  overspeedMs: number
  maxSpeedMs: number
  avgSpeedMs: number | null
  route: RoutePoint[]   // shared reference, do not mutate
}

export interface TripDraft extends Omit<TripSnapshot, 'avgSpeedMs'> {
  pausedSince: number | null
  stoppedStreakMs: number
}

/** Pure trip state machine. No timers, no GPS, no storage, so it can be tested on its own. */
export class TripRecorder {
  autoPause = false

  private st: TripState = 'idle'
  private reason: PauseReason | null = null
  private profile: VehicleProfile = 'car'
  private startedAt = 0
  private endedAt: number | null = null
  private distanceM = 0
  private movingMs = 0
  private stoppedMs = 0
  private pausedMs = 0
  private overMs = 0
  private maxSpeedMs = 0
  private route: RoutePoint[] = []
  private pausedSince: number | null = null
  private streak = 0

  get state(): TripState {
    return this.st
  }

  start(profile: VehicleProfile, now: number): boolean {
    if (this.st !== 'idle') return false
    this.reset()
    this.profile = profile
    this.startedAt = now
    this.st = 'running'
    return true
  }

  pause(now: number): boolean {
    if (this.st !== 'running') return false
    this.st = 'paused'
    this.reason = 'manual'
    this.pausedSince = now
    return true
  }

  resume(now: number): boolean {
    if (this.st !== 'paused') return false
    this.closePause(now)
    this.st = 'running'
    this.reason = null
    this.streak = 0
    return true
  }

  /** Ends the trip. It stays in memory as 'finished' until it is saved or discarded. */
  stop(now: number): boolean {
    if (this.st !== 'running' && this.st !== 'paused') return false
    if (this.st === 'paused') this.closePause(now)
    this.st = 'finished'
    this.reason = null
    this.endedAt = now
    return true
  }

  reset(): void {
    this.st = 'idle'
    this.reason = null
    this.startedAt = 0
    this.endedAt = null
    this.distanceM = 0
    this.movingMs = 0
    this.stoppedMs = 0
    this.pausedMs = 0
    this.overMs = 0
    this.maxSpeedMs = 0
    this.route = []
    this.pausedSince = null
    this.streak = 0
  }

  onSample(s: TripSample): void {
    if (this.st === 'paused' && this.reason === 'auto' && s.moving) {
      this.resume(s.t) // vehicle started moving again
    }
    if (this.st !== 'running') return

    this.distanceM += s.distM
    if (s.dtMs > 0) {
      if (s.moving) this.movingMs += s.dtMs
      else this.stoppedMs += s.dtMs
    }
    if (s.moving && s.speedMs > this.maxSpeedMs) this.maxSpeedMs = s.speedMs
    if (s.over && s.moving) this.overMs += s.dtMs

    this.addRoutePoint(s)

    if (s.moving) this.streak = 0
    else this.streak += s.dtMs

    if (this.autoPause && this.streak >= TRIP_CONFIG.AUTO_PAUSE_AFTER_MS) {
      this.st = 'paused'
      this.reason = 'auto'
      this.pausedSince = s.t
    }
  }

  snapshot(): TripSnapshot {
    return {
      state: this.st,
      pauseReason: this.reason,
      profile: this.profile,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      distanceM: this.distanceM,
      movingMs: this.movingMs,
      stoppedMs: this.stoppedMs,
      pausedMs: this.pausedMs,
      overspeedMs: this.overMs,
      maxSpeedMs: this.maxSpeedMs,
      avgSpeedMs: this.movingMs > 0 ? this.distanceM / (this.movingMs / 1000) : null,
      route: this.route,
    }
  }

  /** Builds the record to save. Only valid once the trip is 'finished'. */
  toTrip(): Trip | null {
    if (this.st !== 'finished' || this.endedAt == null) return null
    const snap = this.snapshot()
    return {
      profile: snap.profile,
      startedAt: snap.startedAt,
      endedAt: this.endedAt,
      distanceM: snap.distanceM,
      movingMs: snap.movingMs,
      stoppedMs: snap.stoppedMs,
      pausedMs: snap.pausedMs,
      overspeedMs: snap.overspeedMs,
      maxSpeedMs: snap.maxSpeedMs,
      avgSpeedMs: snap.avgSpeedMs ?? 0,
      route: this.route.slice(),
    }
  }

  exportDraft(): TripDraft {
    const { avgSpeedMs: _avg, ...rest } = this.snapshot()
    return { ...rest, route: this.route.slice(), pausedSince: this.pausedSince, stoppedStreakMs: this.streak }
  }

  /** Restores a draft after an app restart. A trip that was running comes back paused. */
  restore(d: TripDraft, savedAt: number): void {
    this.reset()
    this.st = d.state
    this.reason = d.pauseReason
    this.profile = d.profile
    this.startedAt = d.startedAt
    this.endedAt = d.endedAt
    this.distanceM = d.distanceM
    this.movingMs = d.movingMs
    this.stoppedMs = d.stoppedMs
    this.pausedMs = d.pausedMs
    this.overMs = typeof d.overspeedMs === 'number' ? d.overspeedMs : 0
    this.maxSpeedMs = d.maxSpeedMs
    this.route = d.route.slice()
    this.pausedSince = d.pausedSince
    this.streak = d.stoppedStreakMs
    if (this.st === 'running') {
      this.st = 'paused'
      this.reason = 'manual'
      this.pausedSince = savedAt // the time the app was closed counts as paused
    }
  }

  private closePause(now: number): void {
    if (this.pausedSince != null) this.pausedMs += Math.max(0, now - this.pausedSince)
    this.pausedSince = null
  }

  private addRoutePoint(s: TripSample): void {
    const last = this.route[this.route.length - 1]
    const far = !last || haversineM(last.lat, last.lng, s.lat, s.lng) >= TRIP_CONFIG.ROUTE_MIN_MOVE_M
    const old = !last || s.t - last.t >= TRIP_CONFIG.ROUTE_MAX_GAP_MS
    if (far || old) this.route.push({ lat: s.lat, lng: s.lng, t: s.t, speedMs: s.speedMs })
  }
}
