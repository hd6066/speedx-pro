export type Period = 'day' | 'week' | 'month'

/** A saved trip without its route. */
export interface TripSummary {
  id?: number
  profile: 'bike' | 'car'
  startedAt: number
  endedAt: number
  distanceM: number
  movingMs: number
  stoppedMs: number
  pausedMs: number
  overspeedMs?: number
  maxSpeedMs: number
  avgSpeedMs: number
}

export const tripDurationMs = (t: Pick<TripSummary, 'movingMs' | 'stoppedMs'>): number => t.movingMs + t.stoppedMs

/** Start of the day / week (Monday) / month that contains t, in the device's time zone. */
export function periodStart(t: number, p: Period): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  if (p === 'week') d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
  if (p === 'month') d.setDate(1)
  return d.getTime()
}

/** Moves a period start by n periods (negative = past). */
export function shiftPeriod(start: number, p: Period, n: number): number {
  const d = new Date(start)
  if (p === 'day') d.setDate(d.getDate() + n)
  else if (p === 'week') d.setDate(d.getDate() + 7 * n)
  else d.setMonth(d.getMonth() + n)
  return d.getTime()
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function periodLabel(start: number, p: Period): string {
  const d = new Date(start)
  return p === 'month' ? `${MON[d.getMonth()]} ${String(d.getFullYear()).slice(2)}` : `${d.getDate()} ${MON[d.getMonth()]}`
}

export interface Totals {
  trips: number
  distanceM: number
  movingMs: number
  stoppedMs: number
  maxSpeedMs: number
  /** distance / moving time, null if never moved */
  avgSpeedMs: number | null
}

export function totals(trips: readonly TripSummary[]): Totals {
  let distanceM = 0, movingMs = 0, stoppedMs = 0, maxSpeedMs = 0
  for (const t of trips) {
    distanceM += t.distanceM
    movingMs += t.movingMs
    stoppedMs += t.stoppedMs
    if (t.maxSpeedMs > maxSpeedMs) maxSpeedMs = t.maxSpeedMs
  }
  return { trips: trips.length, distanceM, movingMs, stoppedMs, maxSpeedMs, avgSpeedMs: movingMs > 0 ? distanceM / (movingMs / 1000) : null }
}

export interface Bucket extends Totals {
  start: number
  label: string
}

/** The last `count` periods ending with the one that contains `now`. Periods with no trips are kept (empty). */
export function bucketize(trips: readonly TripSummary[], p: Period, count: number, now: number): Bucket[] {
  const lastStart = periodStart(now, p)
  const starts: number[] = []
  for (let i = count - 1; i >= 0; i--) starts.push(shiftPeriod(lastStart, p, -i))
  const groups = new Map<number, TripSummary[]>(starts.map((s) => [s, []]))
  for (const t of trips) groups.get(periodStart(t.startedAt, p))?.push(t)
  return starts.map((start) => ({ start, label: periodLabel(start, p), ...totals(groups.get(start) ?? []) }))
}

export interface Records {
  maxSpeed: TripSummary | null
  longestDistance: TripSummary | null
  longestTime: TripSummary | null
  bestAvgSpeed: TripSummary | null
}

const MIN_MOVING_FOR_AVG_RECORD_MS = 60_000

export function records(trips: readonly TripSummary[]): Records {
  const best = (score: (t: TripSummary) => number, eligible: (t: TripSummary) => boolean = () => true) => {
    let top: TripSummary | null = null
    for (const t of trips) if (eligible(t) && (top === null || score(t) > score(top))) top = t
    return top && score(top) > 0 ? top : null
  }
  return {
    maxSpeed: best((t) => t.maxSpeedMs),
    longestDistance: best((t) => t.distanceM),
    longestTime: best(tripDurationMs),
    bestAvgSpeed: best((t) => t.avgSpeedMs, (t) => t.movingMs >= MIN_MOVING_FOR_AVG_RECORD_MS),
  }
}
