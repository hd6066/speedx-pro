// Run: node --experimental-strip-types scripts/backup-selftest.ts   (Node 22.6+)
import { buildBackup, parseBackup, planMerge, tripKey, BACKUP_VERSION, BACKUP_LIMITS } from '../src/core/backup/format.ts'
import { DEFAULT_STORED } from '../src/store/settingsModel.ts'
import type { Trip } from '../src/core/trip/types.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const THEMES = ['neon-blue', 'luxury-gold', 'sport-red', 'minimal-white']
const T0 = Date.UTC(2026, 11, 1, 8, 0, 0)

const trip = (i: number, o: Partial<Trip> = {}): Trip => ({
  id: i + 100, profile: i % 2 ? 'bike' : 'car', startedAt: T0 + i * 3_600_000, endedAt: T0 + i * 3_600_000 + 900_000,
  distanceM: 5000 + i, movingMs: 800_000, stoppedMs: 100_000, pausedMs: 0, overspeedMs: 3000, maxSpeedMs: 25, avgSpeedMs: 9,
  route: [{ lat: 26.2, lng: 77.3, t: T0 + i * 3_600_000, speedMs: 10 }, { lat: 26.201, lng: 77.3, t: T0 + i * 3_600_000 + 10_000, speedMs: 11 }], ...o,
})
/** JSON with keys sorted, so two objects with the same content compare equal whatever their key order. */
const canon = (v: unknown): string => JSON.stringify(v, (_k, x) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x as object).sort(([a], [b]) => a.localeCompare(b))) : x))
const roundtrip = (b: unknown) => parseBackup(JSON.stringify(b), THEMES)

{ // round trip
  const file = buildBackup(DEFAULT_STORED, [trip(1), trip(2)], '0.3.0', T0, THEMES)
  ok('file header', file.format === 'speedx-pro-backup' && file.version === BACKUP_VERSION && file.app === '0.3.0')
  ok('trip ids are not exported', file.trips.every((t) => !('id' in t)))
  const r = roundtrip(file)
  ok('parses', r.ok)
  if (r.ok) {
    ok('2 trips restored', r.backup.trips.length === 2 && r.backup.skippedTrips === 0)
    ok('trip data identical (without id)', canon(r.backup.trips[0]) === canon(file.trips[0]))
    ok('routes kept', r.backup.trips[0].route.length === 2)
    ok('settings kept', JSON.stringify(r.backup.settings) === JSON.stringify(DEFAULT_STORED))
    ok('over-speed time kept', r.backup.trips[0].overspeedMs === 3000)
  }
}
{ // no settings in file
  const r = roundtrip(buildBackup(null, [trip(1)], '0.3.0', T0, THEMES))
  ok('missing settings stay null', r.ok && r.backup.settings === null)
}
{ // rejected files
  ok('not json', (() => { const r = parseBackup('hello {', THEMES); return !r.ok && r.reason === 'not-json' })())
  ok('other json file', (() => { const r = roundtrip({ hello: 1 }); return !r.ok && r.reason === 'not-backup' })())
  ok('json null', (() => { const r = parseBackup('null', THEMES); return !r.ok && r.reason === 'not-backup' })())
  ok('trips not a list', (() => { const r = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: 'x' }); return !r.ok && r.reason === 'not-backup' })())
  ok('backup from a newer app', (() => { const r = roundtrip({ format: 'speedx-pro-backup', version: BACKUP_VERSION + 1, trips: [] }); return !r.ok && r.reason === 'too-new' })())
  ok('missing version', (() => { const r = roundtrip({ format: 'speedx-pro-backup', trips: [] }); return !r.ok && r.reason === 'too-new' })())
  ok('huge text rejected', (() => { const r = parseBackup('x'.repeat(BACKUP_LIMITS.MAX_TEXT_CHARS + 1), THEMES); return !r.ok && r.reason === 'too-big' })())
  ok('too many trips rejected', (() => { const r = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: new Array(BACKUP_LIMITS.MAX_TRIPS + 1).fill({}) }); return !r.ok && r.reason === 'too-big' })())
}
{ // damaged trips are skipped, good ones kept
  const good = buildBackup(null, [trip(1)], 'x', T0, THEMES).trips[0]
  const file = { format: 'speedx-pro-backup', version: 1, trips: [
    good,
    { ...good, profile: 'boat' },                         // unknown vehicle
    { ...good, distanceM: -5 },                            // impossible distance
    { ...good, maxSpeedMs: 9999 },                         // impossible speed
    { ...good, endedAt: good.startedAt - 1 },              // ends before it starts
    { ...good, startedAt: 'yesterday' },                   // not a time
    { ...good, avgSpeedMs: null },
    null, 42, 'trip',
  ] }
  const r = roundtrip(file)
  ok('only the good trip survives', r.ok && r.backup.trips.length === 1 && r.backup.skippedTrips === 9)
}
{ // damaged GPS points are dropped, trip stays
  const good = buildBackup(null, [trip(1)], 'x', T0, THEMES).trips[0]
  const route = [...good.route, { lat: 999, lng: 0, t: T0, speedMs: 1 }, { lat: 1, lng: 2, t: 'x', speedMs: 1 }, { lat: 1, lng: 2, t: T0, speedMs: -3 }, null]
  const r = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: [{ ...good, route }] })
  ok('bad points dropped and counted', r.ok && r.backup.trips[0].route.length === 2 && r.backup.droppedPoints === 4)
  const r2 = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: [{ ...good, route: 'nope' }] })
  ok('route that is not a list -> empty route', r2.ok && r2.backup.trips[0].route.length === 0)
}
{ // unknown fields are not passed through
  const good = buildBackup(null, [trip(1)], 'x', T0, THEMES).trips[0]
  const r = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: [{ ...good, id: 7, evil: '<script>', __proto__: { polluted: true } }] })
  ok('extra fields and id stripped', r.ok && !('evil' in r.backup.trips[0]) && !('id' in r.backup.trips[0]))
  ok('no prototype pollution', ({} as Record<string, unknown>).polluted === undefined)
}
{ // settings from a backup are sanitised
  const r = roundtrip({ format: 'speedx-pro-backup', version: 1, trips: [], settings: { profiles: {}, hud: { color: 'pink' }, alerts: { repeatSec: 7 } } })
  ok('bad settings values replaced by defaults', r.ok && r.backup.settings?.hud.color === 'theme' && r.backup.settings?.alerts.repeatSec === 10)
}
{ // merge
  const a = trip(1), b = trip(2)
  const incoming = buildBackup(null, [a, b, trip(3), trip(3)], 'x', T0, THEMES).trips
  const plan = planMerge(new Set([tripKey(a)]), incoming)
  ok('existing trip is not added twice', plan.toAdd.length === 2 && plan.duplicates === 2)
  ok('duplicates inside the file are ignored too', new Set(plan.toAdd.map(tripKey)).size === plan.toAdd.length)
  ok('merge into empty adds all unique', planMerge(new Set(), incoming).toAdd.length === 3)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
