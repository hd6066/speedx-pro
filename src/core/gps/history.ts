export interface SpeedPoint {
  t: number        // ms since epoch
  speedMs: number
}

export const HISTORY_WINDOW_MS = 90_000

/** The most recent minute and a half of speed, for the live speed trace. */
export class SpeedHistory {
  private pts: SpeedPoint[] = []

  add(t: number, speedMs: number): void {
    if (!Number.isFinite(t) || !Number.isFinite(speedMs)) return
    const last = this.pts[this.pts.length - 1]
    if (last && t <= last.t) return
    this.pts.push({ t, speedMs })
    const cutoff = t - HISTORY_WINDOW_MS
    let drop = 0
    while (drop < this.pts.length && this.pts[drop].t < cutoff) drop++
    if (drop > 0) this.pts = this.pts.slice(drop)
  }

  clear(): void {
    this.pts = []
  }

  points(): SpeedPoint[] {
    return this.pts
  }
}
