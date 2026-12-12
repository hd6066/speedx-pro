import { useSyncExternalStore } from 'react'
import { db } from '../db/schema'
import { gpsEngine } from '../core/gps/engine'
import { TripRecorder, type TripDraft, type TripSample, type TripSnapshot } from '../core/trip/recorder'
import type { VehicleProfile } from '../core/trip/types'
import { alertController } from './alerts'

const DRAFT_KEY = 'activeTripDraft'
const PERSIST_EVERY_MS = 10_000

export interface TripView {
  snap: TripSnapshot
  /** true when this trip was restored after the app was closed */
  recovered: boolean
  saving: boolean
  error: string | null
}

function isDraft(v: unknown): v is TripDraft {
  const d = v as TripDraft | null
  return !!d && typeof d === 'object' && typeof d.state === 'string' && d.state !== 'idle' &&
    typeof d.distanceM === 'number' && typeof d.startedAt === 'number' && Array.isArray(d.route)
}

class TripManager {
  private rec = new TripRecorder()
  private view: TripView = { snap: this.rec.snapshot(), recovered: false, saving: false, error: null }
  private listeners = new Set<() => void>()
  private lastPersist = 0

  constructor() {
    gpsEngine.onSample((s) => this.onSample(s))
    void this.load()
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  getView = (): TripView => this.view

  private emit(patch: Partial<Omit<TripView, 'snap'>> = {}): void {
    this.view = { ...this.view, ...patch, snap: this.rec.snapshot() }
    this.listeners.forEach((l) => l())
  }

  private persist(): void {
    this.lastPersist = Date.now()
    const op = this.rec.state === 'idle'
      ? db.settings.delete(DRAFT_KEY)
      : db.settings.put({ key: DRAFT_KEY, value: { draft: this.rec.exportDraft(), updatedAt: Date.now() } })
    Promise.resolve(op).catch((e) => console.error('Trip draft save failed', e))
  }

  private async load(): Promise<void> {
    try {
      const row = await db.settings.get(DRAFT_KEY)
      const v = row?.value as { draft?: unknown; updatedAt?: number } | undefined
      if (this.rec.state === 'idle' && v && isDraft(v.draft)) {
        this.rec.restore(v.draft, typeof v.updatedAt === 'number' ? v.updatedAt : Date.now())
        this.emit({ recovered: true })
        this.persist()
      }
    } catch (e) {
      console.error('Trip draft load failed', e)
    }
  }

  setAutoPause(on: boolean): void {
    this.rec.autoPause = on
  }

  start(profile: VehicleProfile): void {
    if (!this.rec.start(profile, Date.now())) return
    const gps = gpsEngine.getState().status
    if (gps === 'idle' || gps === 'permission-denied' || gps === 'services-disabled') void gpsEngine.start()
    this.emit({ recovered: false, error: null })
    this.persist()
  }

  pause(): void { if (this.rec.pause(Date.now())) { this.emit(); this.persist() } }
  resume(): void { if (this.rec.resume(Date.now())) { this.emit(); this.persist() } }
  stop(): void { if (this.rec.stop(Date.now())) { this.emit(); this.persist() } }

  discard(): void {
    this.rec.reset()
    this.emit({ recovered: false, saving: false, error: null })
    this.persist()
  }

  async save(): Promise<void> {
    const trip = this.rec.toTrip()
    if (!trip || this.view.saving) return
    this.emit({ saving: true, error: null })
    try {
      await db.trips.add(trip)
      this.rec.reset()
      this.emit({ saving: false, recovered: false })
      this.persist()
    } catch (e) {
      console.error('Trip save failed', e)
      this.emit({ saving: false, error: 'Trip save nahi ho payi. Dobara try karein, trip abhi bhi safe hai.' })
    }
  }

  private onSample(s: TripSample): void {
    const before = this.rec.state
    if (before !== 'running' && !(before === 'paused' && this.view.snap.pauseReason === 'auto')) return
    const reasonBefore = this.view.snap.pauseReason
    this.rec.onSample({ ...s, over: alertController.isOver(s.speedMs) })
    this.emit()
    const changed = this.rec.state !== before || this.view.snap.pauseReason !== reasonBefore
    if (changed || Date.now() - this.lastPersist >= PERSIST_EVERY_MS) this.persist()
  }
}

export const tripManager = new TripManager()

export function useTripView(): TripView {
  return useSyncExternalStore(tripManager.subscribe, tripManager.getView)
}
