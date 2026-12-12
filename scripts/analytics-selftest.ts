// Run: node --experimental-strip-types scripts/analytics-selftest.ts   (Node 22.6+)
import { periodStart, shiftPeriod, bucketize, totals, records, periodLabel, type TripSummary } from '../src/core/analytics/stats.ts'
import { tripsToCsv, routeToCsv, csvEscape } from '../src/core/export/csv.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const at = (y: number, m: number, d: number, h = 10) => new Date(y, m - 1, d, h, 0, 0).getTime()
const trip = (start: number, o: Partial<TripSummary> = {}): TripSummary => ({
  profile: 'car', startedAt: start, endedAt: start + 600_000, distanceM: 5000, movingMs: 500_000, stoppedMs: 100_000,
  pausedMs: 0, maxSpeedMs: 20, avgSpeedMs: 10, ...o,
})

// 2026-12-07 is a Monday
ok('week starts Monday (Wed -> Mon)', periodStart(at(2026, 12, 9), 'week') === at(2026, 12, 7, 0))
ok('week starts Monday (Sun -> Mon)', periodStart(at(2026, 12, 13, 23), 'week') === at(2026, 12, 7, 0))
ok('month start', periodStart(at(2026, 12, 25), 'month') === at(2026, 12, 1, 0))
ok('day start', periodStart(at(2026, 12, 9, 17), 'day') === at(2026, 12, 9, 0))
ok('shift month across year', shiftPeriod(at(2026, 1, 1, 0), 'month', -1) === at(2025, 12, 1, 0))
ok('label month', periodLabel(at(2026, 12, 1, 0), 'month') === 'Dec 26')

{
  const now = at(2026, 12, 9, 12)
  const trips = [trip(at(2026, 12, 9), { distanceM: 10000, movingMs: 1000_000 }), trip(at(2026, 12, 9, 15), { distanceM: 5000, movingMs: 500_000, maxSpeedMs: 30 }), trip(at(2026, 12, 7))]
  const b = bucketize(trips, 'day', 7, now)
  ok('7 day buckets, empty ones kept', b.length === 7 && b[0].trips === 0)
  const today = b[6]
  ok('today has 2 trips', today.trips === 2)
  ok('today distance adds up', today.distanceM === 15000)
  ok('today max speed', today.maxSpeedMs === 30)
  ok('avg speed = distance / moving time (not mean of means)', today.avgSpeedMs !== null && Math.abs(today.avgSpeedMs - 10) < 1e-9)
  ok('empty bucket avg null', b[0].avgSpeedMs === null)
  const w = bucketize(trips, 'week', 4, now)
  ok('all 3 trips in this week', w[3].trips === 3)
  ok('old trips outside range ignored', bucketize([trip(at(2020, 1, 1))], 'day', 7, now).every((x) => x.trips === 0))
}
{
  const t1 = trip(at(2026, 12, 1), { maxSpeedMs: 40, distanceM: 1000 })
  const t2 = trip(at(2026, 12, 2), { distanceM: 90000, movingMs: 4000_000, stoppedMs: 500_000, avgSpeedMs: 22.5 })
  const t3 = trip(at(2026, 12, 3), { avgSpeedMs: 50, movingMs: 5_000 })   // too short for avg record
  const r = records([t1, t2, t3])
  ok('max speed record', r.maxSpeed === t1)
  ok('longest distance record', r.longestDistance === t2)
  ok('longest time record', r.longestTime === t2)
  ok('avg speed record ignores very short trips', r.bestAvgSpeed === t2)
  const e = records([])
  ok('no trips -> no records', e.maxSpeed === null && e.bestAvgSpeed === null)
  ok('totals of nothing', totals([]).avgSpeedMs === null && totals([]).trips === 0)
}
{
  ok('csv escape comma', csvEscape('a,b') === '"a,b"')
  ok('csv escape quote', csvEscape('a"b') === '"a""b"')
  const csv = tripsToCsv([trip(Date.UTC(2026, 11, 7, 6, 0, 0), { id: 3, distanceM: 12345, maxSpeedMs: 25, overspeedMs: 4200 })])
  const lines = csv.trim().split('\r\n')
  ok('csv header + 1 row', lines.length === 2 && lines[0].startsWith('id,profile,start_utc'))
  ok('csv values metric', lines[1] === '3,car,2026-12-07T06:00:00.000Z,2026-12-07T06:10:00.000Z,12.345,500,100,0,4,90.0,36.0')
  const rc = routeToCsv([{ lat: 26.1, lng: 77.2, t: Date.UTC(2026, 0, 1), speedMs: 10 }]).trim().split('\r\n')
  ok('route csv', rc[1] === '2026-01-01T00:00:00.000Z,26.100000,77.200000,36.0')
  ok('empty csv still has header', tripsToCsv([]).trim().split('\r\n').length === 1)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
