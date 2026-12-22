export const POOR_ACCURACY_M = 50

export interface FixStatsView {
  total: number
  poor: number                 // fixes worse than POOR_ACCURACY_M
  avgIntervalMs: number | null // time between the last few fixes
  avgAccuracyM: number | null  // average accuracy of the last few fixes
  lastFixAt: number | null     // when the newest fix arrived (ms since epoch)
}

const WINDOW = 10

/** Counts GPS fixes so the diagnostics screen can show how healthy the signal is. */
export class FixStats {
  private total = 0
  private poor = 0
  private times: number[] = []
  private acc: number[] = []
  private last: number | null = null

  record(fixTimestamp: number, accuracyM: number, nowMs: number): void {
    this.total++
    if (!(accuracyM <= POOR_ACCURACY_M)) this.poor++
    this.last = nowMs
    this.times.push(fixTimestamp)
    if (Number.isFinite(accuracyM)) this.acc.push(accuracyM)
    if (this.times.length > WINDOW) this.times.shift()
    if (this.acc.length > WINDOW) this.acc.shift()
  }

  reset(): void {
    this.total = 0
    this.poor = 0
    this.times = []
    this.acc = []
    this.last = null
  }

  view(): FixStatsView {
    const n = this.times.length
    const span = n >= 2 ? this.times[n - 1] - this.times[0] : 0
    return {
      total: this.total,
      poor: this.poor,
      avgIntervalMs: n >= 2 && span > 0 ? span / (n - 1) : null,
      avgAccuracyM: this.acc.length ? this.acc.reduce((s, v) => s + v, 0) / this.acc.length : null,
      lastFixAt: this.last,
    }
  }
}

export function accuracyLabel(m: number | null): string {
  if (m == null) return '--'
  return m <= 5 ? 'Excellent' : m <= 10 ? 'Good' : m <= 25 ? 'Fair' : 'Poor'
}

/** 0 to 4 bars for the signal indicator. No bars unless the GPS is really delivering usable fixes. */
export function signalLevel(usable: boolean, accuracyM: number | null): number {
  if (!usable || accuracyM == null || !Number.isFinite(accuracyM)) return 0
  return accuracyM <= 5 ? 4 : accuracyM <= 10 ? 3 : accuracyM <= 25 ? 2 : accuracyM <= POOR_ACCURACY_M ? 1 : 0
}
