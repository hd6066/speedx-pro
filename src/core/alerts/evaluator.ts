/** Alert settings turned into numbers the evaluator and notifier use. Speeds are m/s. */
export interface AlertConfig {
  enabled: boolean
  limitMs: number        // the speed limit
  thresholdMs: number    // limit + sensitivity margin; alerts start above this
  repeatMs: number
  audio: boolean
  voice: boolean
  vibration: boolean
}

export const ALERT_TIMING = {
  SUSTAIN_MS: 2000,      // must stay over for this long before the first alert (ignores one-fix spikes)
  EXIT_FACTOR: 0.97,     // must drop 3% below the threshold to end the episode (stops flapping)
} as const

export interface EvalResult {
  over: boolean   // currently above the threshold
  fire: boolean   // play an alert for this sample
}

export interface EvalTotals {
  episodeMs: number  // length of the current over-speed episode (0 when not over)
  totalMs: number    // all over-speed time since the last reset
}

/** Pure alert logic: when to fire, how often, and how long the driver was over the limit. */
export class AlertEvaluator {
  private over = false
  private overSince = 0
  private lastFire: number | null = null
  private episodeMs = 0
  private totalMs = 0

  /** Call for every accepted GPS sample. t = sample time (ms), dtMs = time it covers. */
  sample(cfg: AlertConfig, speedMs: number, dtMs: number, t: number): EvalResult {
    if (!cfg.enabled || !(cfg.thresholdMs > 0) || !Number.isFinite(speedMs)) {
      this.endEpisode()
      return { over: false, fire: false }
    }
    const exit = cfg.thresholdMs * ALERT_TIMING.EXIT_FACTOR
    const isOver = speedMs > cfg.thresholdMs || (this.over && speedMs >= exit)
    if (!isOver) {
      this.endEpisode()
      return { over: false, fire: false }
    }
    if (!this.over) {
      this.over = true
      this.overSince = t
      this.lastFire = null
    }
    this.episodeMs += dtMs
    this.totalMs += dtMs
    const sustained = t - this.overSince >= ALERT_TIMING.SUSTAIN_MS
    const due = this.lastFire === null || t - this.lastFire >= cfg.repeatMs
    const fire = sustained && due
    if (fire) this.lastFire = t
    return { over: true, fire }
  }

  /** Ends the current episode (speed dropped, GPS lost, alerts turned off). Totals are kept. */
  endEpisode(): void {
    this.over = false
    this.lastFire = null
    this.episodeMs = 0
  }

  resetTotals(): void {
    this.endEpisode()
    this.totalMs = 0
  }

  totals(): EvalTotals {
    return { episodeMs: this.episodeMs, totalMs: this.totalMs }
  }

  get isOver(): boolean {
    return this.over
  }
}
