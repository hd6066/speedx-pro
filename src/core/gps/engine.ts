import { Capacitor } from '@capacitor/core'
import { Geolocation, type Position } from '@capacitor/geolocation'
import { GpsProcessor } from './processor'
import { EMPTY_LIVE, type LiveState } from './live'
import type { GpsFix, GpsStatus } from './types'
import type { TripSample } from '../trip/recorder'

const SIGNAL_LOST_AFTER_MS = 8000
const WATCHDOG_MS = 2000

type Listener = () => void

function toFix(p: Position): GpsFix {
  const c = p.coords
  return {
    lat: c.latitude,
    lng: c.longitude,
    accuracy: c.accuracy,
    altitude: c.altitude ?? null,
    heading: c.heading ?? null,
    rawSpeed: c.speed ?? null,
    timestamp: p.timestamp,
  }
}

class GpsEngine {
  private state: LiveState = EMPTY_LIVE
  private listeners = new Set<Listener>()
  private processor = new GpsProcessor()
  private watchId: string | null = null
  private watchdog: ReturnType<typeof setInterval> | null = null
  private lastFixAt = 0
  private lastHeading: number | null = null
  private running = false
  private sampleListeners = new Set<(s: TripSample) => void>()

  subscribe = (l: Listener): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  getState = (): LiveState => this.state

  /** Every accepted GPS fix (used by trip recording). */
  onSample = (l: (s: TripSample) => void): (() => void) => {
    this.sampleListeners.add(l)
    return () => this.sampleListeners.delete(l)
  }

  private fixListeners = new Set<(fix: GpsFix) => void>()

  /** Every raw GPS fix, before filtering. The trip recorder uses its own filter on these. */
  subscribeFix = (l: (fix: GpsFix) => void): (() => void) => {
    this.fixListeners.add(l)
    return () => this.fixListeners.delete(l)
  }

  private emit(patch: Partial<LiveState>): void {
    this.state = { ...this.state, ...patch }
    this.listeners.forEach((l) => l())
  }

  private emitStats(): void {
    const st = this.processor.stats()
    if (st.accepted === 0) return
    this.emit({
      maxSpeedMs: st.maxSpeedMs,
      avgSpeedMs: st.avgSpeedMs,
      distanceM: st.distanceM,
      movingMs: st.movingMs,
      stoppedMs: st.stoppedMs,
    })
  }

  async start(): Promise<void> {
    if (this.running) return
    this.running = true
    this.emit({ status: 'requesting-permission' })
    // On a real Android app we ask for permission explicitly. In a web browser the Capacitor
    // plugin cannot do that, so we skip it and let watchPosition() trigger the browser prompt.
    const native = Capacitor.isNativePlatform()
    try {
      let perm = await Geolocation.checkPermissions()
      if (native && perm.location !== 'granted') {
        perm = await Geolocation.requestPermissions({ permissions: ['location'] })
      }
      if (perm.location === 'denied' || (native && perm.location !== 'granted')) {
        this.running = false
        this.emit({ status: 'permission-denied' })
        return
      }
    } catch (e) {
      if (native) {
        this.running = false
        this.emit({ status: this.classifyError(e, false) })
        return
      }
      // Web: Permissions API unavailable, continue and let the browser ask.
    }

    this.processor.breakContinuity()
    this.lastFixAt = 0
    this.emit({ status: 'searching', speedMs: null, source: 'none' })

    try {
      this.watchId = await Geolocation.watchPosition(
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
        (pos, err) => {
          if (err || !pos) {
            const status = this.classifyError(err, this.lastFixAt > 0)
            if (status === 'permission-denied' || status === 'services-disabled') {
              // Fatal: stop tracking so the Start GPS button works again after the user fixes it.
              void this.stop().then(() => this.emit({ status }))
            }
            // Anything else (one missed update, timeout) is usually brief. The watchdog marks the
            // signal as lost if no fix arrives within SIGNAL_LOST_AFTER_MS.
            return
          }
          this.onPosition(pos)
        },
      )
    } catch (e) {
      this.running = false
      this.emit({ status: this.classifyError(e, false) })
      return
    }
    this.watchdog = setInterval(() => this.checkSignal(), WATCHDOG_MS)
  }

  async stop(): Promise<void> {
    this.running = false
    if (this.watchdog) clearInterval(this.watchdog)
    this.watchdog = null
    const id = this.watchId
    this.watchId = null
    if (id) {
      try { await Geolocation.clearWatch({ id }) } catch (e) { console.error('clearWatch failed', e) }
    }
    this.emit({ status: 'idle', speedMs: null, source: 'none' })
  }

  /** Clears session stats (max, average, distance, times). Does not touch GPS tracking. */
  resetSession(): void {
    this.processor.reset()
    this.emit({ maxSpeedMs: null, avgSpeedMs: null, distanceM: null, movingMs: null, stoppedMs: null })
  }

  private onPosition(pos: Position): void {
    const fix = toFix(pos)
    this.lastFixAt = Date.now()
    this.fixListeners.forEach((l) => l(fix))
    const res = this.processor.process(fix)

    const loc: Partial<LiveState> = {}
    if (Number.isFinite(fix.accuracy)) loc.accuracyM = fix.accuracy
    if (Number.isFinite(fix.lat) && Number.isFinite(fix.lng) && Math.abs(fix.lat) <= 90 && Math.abs(fix.lng) <= 180) {
      loc.latitude = fix.lat
      loc.longitude = fix.lng
    }
    if (fix.altitude != null && Number.isFinite(fix.altitude)) loc.altitudeM = fix.altitude

    switch (res.kind) {
      case 'low-accuracy':
        this.emit({ ...loc, status: 'low-accuracy', speedMs: null, source: 'none' })
        return
      case 'invalid':
        this.emit({ status: 'searching', speedMs: null, source: 'none' })
        return
      case 'duplicate':
      case 'outlier':
        return // keep showing the last good reading
      case 'first':
      case 'ok': {
        if (res.moving && fix.heading != null && Number.isFinite(fix.heading) && fix.heading >= 0) {
          this.lastHeading = fix.heading
        }
        const speed = res.speedMs ?? 0
        this.emit({ ...loc, status: 'active', speedMs: res.speedMs, source: res.source, headingDeg: this.lastHeading })
        this.emitStats()
        const sample: TripSample = { t: fix.timestamp, lat: fix.lat, lng: fix.lng, speedMs: speed, moving: res.moving, dtMs: res.dtMs, distM: res.distM }
        this.sampleListeners.forEach((l) => l(sample))
      }
    }
  }

  private checkSignal(): void {
    if (!this.running || this.lastFixAt === 0) return
    const s = this.state.status
    if ((s === 'active' || s === 'low-accuracy') && Date.now() - this.lastFixAt > SIGNAL_LOST_AFTER_MS) {
      this.processor.breakContinuity()
      this.emit({ status: 'signal-lost', speedMs: null, source: 'none' })
    }
  }

  private classifyError(err: unknown, hadFix: boolean): GpsStatus {
    const e = err as { code?: number | string; message?: string } | null
    const msg = (e?.message ?? '').toLowerCase()
    if (e?.code === 1 || /denied|permission/.test(msg)) return 'permission-denied'
    if (/not enabled|disabled|location services|turned off/.test(msg)) return 'services-disabled'
    return hadFix ? 'signal-lost' : 'searching'
  }
}

export const gpsEngine = new GpsEngine()
