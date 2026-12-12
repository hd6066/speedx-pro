import { useSyncExternalStore } from 'react'
import { gpsEngine } from '../core/gps/engine'
import { AlertEvaluator, type AlertConfig } from '../core/alerts/evaluator'
import { installAudioPrimer, playAlert } from '../core/alerts/notify'
import { kmhToSpeed, type SpeedUnit } from '../core/units/units'
import type { TripSample } from '../core/trip/recorder'

export interface AlertView {
  enabled: boolean
  over: boolean
  episodeMs: number
  totalMs: number
}

const OFF: AlertConfig = { enabled: false, limitMs: 0, thresholdMs: 0, repeatMs: 10_000, audio: false, voice: false, vibration: false }
const UNIT_WORDS: Record<SpeedUnit, string> = { kmh: 'kilometers per hour', mph: 'miles per hour', knots: 'knots' }

class AlertController {
  private ev = new AlertEvaluator()
  private cfg: AlertConfig = OFF
  private unit: SpeedUnit = 'kmh'
  private view: AlertView = { enabled: false, over: false, episodeMs: 0, totalMs: 0 }
  private listeners = new Set<() => void>()

  constructor() {
    installAudioPrimer()
    gpsEngine.onSample((s) => this.onSample(s))
    gpsEngine.subscribe(() => {
      // No fresh GPS data: do not keep an over-speed episode running on stale speed.
      if (gpsEngine.getState().status !== 'active') {
        this.ev.endEpisode()
        this.refresh()
      }
    })
  }

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l)
    return () => this.listeners.delete(l)
  }

  getView = (): AlertView => this.view

  setConfig(cfg: AlertConfig, unit: SpeedUnit): void {
    this.cfg = cfg
    this.unit = unit
    if (!cfg.enabled) this.ev.endEpisode()
    this.refresh()
  }

  /** Used by trip recording to count over-speed time. */
  isOver(speedMs: number): boolean {
    return this.cfg.enabled && this.cfg.thresholdMs > 0 && speedMs > this.cfg.thresholdMs
  }

  resetTotals(): void {
    this.ev.resetTotals()
    this.refresh()
  }

  /** Plays the alert once with the current switches. Returns false if every alert type is off. */
  test(): boolean {
    return playAlert(this.cfg, this.speech())
  }

  private speech(): string {
    const limit = Math.round(kmhToSpeed((this.cfg.limitMs * 3.6) || 60, this.unit))
    return `Speed limit exceeded. The limit is ${limit} ${UNIT_WORDS[this.unit]}.`
  }

  private onSample(s: TripSample): void {
    const r = this.ev.sample(this.cfg, s.speedMs, s.dtMs, s.t)
    if (r.fire) playAlert(this.cfg, this.speech())
    this.refresh(r.over)
  }

  private refresh(over = this.ev.isOver): void {
    const t = this.ev.totals()
    const next: AlertView = { enabled: this.cfg.enabled, over, episodeMs: t.episodeMs, totalMs: t.totalMs }
    const p = this.view
    // Only notify when something the screen shows has changed (whole seconds), not on every GPS update.
    if (p.enabled === next.enabled && p.over === next.over &&
        Math.floor(p.episodeMs / 1000) === Math.floor(next.episodeMs / 1000) &&
        Math.floor(p.totalMs / 1000) === Math.floor(next.totalMs / 1000)) return
    this.view = next
    this.listeners.forEach((l) => l())
  }
}

export const alertController = new AlertController()

export function useAlertView(): AlertView {
  return useSyncExternalStore(alertController.subscribe, alertController.getView)
}
