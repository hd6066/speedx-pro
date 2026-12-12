import type { RoutePoint } from '../trip/types'
import type { TripSummary } from '../analytics/stats'

/** CSV always uses metric units so files are comparable. Units are in the column names. */
export function csvEscape(v: string | number): string {
  const s = String(v)
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

const row = (cells: (string | number)[]) => cells.map(csvEscape).join(',')
const f = (n: number, d: number) => (Number.isFinite(n) ? n.toFixed(d) : '')

export function tripsToCsv(trips: readonly TripSummary[]): string {
  const lines = [
    row(['id', 'profile', 'start_utc', 'end_utc', 'distance_km', 'moving_s', 'stopped_s', 'paused_s', 'overspeed_s', 'max_speed_kmh', 'avg_speed_kmh']),
  ]
  for (const t of trips) {
    lines.push(row([
      t.id ?? '', t.profile, new Date(t.startedAt).toISOString(), new Date(t.endedAt).toISOString(),
      f(t.distanceM / 1000, 3), Math.round(t.movingMs / 1000), Math.round(t.stoppedMs / 1000), Math.round(t.pausedMs / 1000), Math.round((t.overspeedMs ?? 0) / 1000),
      f(t.maxSpeedMs * 3.6, 1), f(t.avgSpeedMs * 3.6, 1),
    ]))
  }
  return lines.join('\r\n') + '\r\n'
}

export function routeToCsv(route: readonly RoutePoint[]): string {
  const lines = [row(['time_utc', 'latitude', 'longitude', 'speed_kmh'])]
  for (const p of route) lines.push(row([new Date(p.t).toISOString(), f(p.lat, 6), f(p.lng, 6), f(p.speedMs * 3.6, 1)]))
  return lines.join('\r\n') + '\r\n'
}
