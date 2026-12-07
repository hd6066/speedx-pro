// Run: node --experimental-strip-types scripts/gps-selftest.ts   (Node 22.6+)
import { GpsProcessor, haversineM, isValidFix } from '../src/core/gps/processor.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const fix = (t: number, lat: number, lng: number, o: Record<string, number | null> = {}) => ({
  lat, lng, accuracy: 5, altitude: 100, heading: null, rawSpeed: null as number | null, timestamp: t * 1000, ...o,
})
const M = 1 / 111320 // ~1 metre in degrees latitude

ok('invalid: 0,0 rejected', !isValidFix(fix(0, 0, 0)))
ok('invalid: lat 95 rejected', !isValidFix(fix(0, 95, 10)))
ok('haversine ~111km per degree', Math.abs(haversineM(0, 0, 1, 0) - 111195) < 300)

{ // stationary with GPS drift: tiny wobble, no raw speed -> no distance
  const p = new GpsProcessor()
  for (let i = 0; i < 30; i++) p.process(fix(i, 26 + (i % 2) * 2 * M, 77 + (i % 3) * 1.5 * M))
  const s = p.stats()
  ok('stationary drift adds 0 distance', s.distanceM === 0)
  ok('stationary counts stopped time', s.stoppedMs > 20000)
}
{ // moving with real GPS speed 10 m/s for 20 s
  const p = new GpsProcessor()
  let last: any
  for (let i = 0; i <= 20; i++) last = p.process(fix(i, 26 + i * 10 * M, 77, { rawSpeed: 10 }))
  const s = p.stats()
  ok('gps speed labelled gps', last.kind === 'ok' && last.source === 'gps')
  ok('fix reports dt and distance', last.kind === 'ok' && last.dtMs === 1000 && Math.abs(last.distM - 10) < 0.01)
  ok('distance ~200 m', Math.abs(s.distanceM - 200) < 5)
  ok('max speed 10 m/s', s.maxSpeedMs === 10)
  ok('avg speed 10 m/s', s.avgSpeedMs !== null && Math.abs(s.avgSpeedMs - 10) < 0.1)
}
{ // fallback estimated speed (no raw speed), 10 m/s
  const p = new GpsProcessor()
  let last: any
  for (let i = 0; i <= 10; i++) last = p.process(fix(i, 26 + i * 10 * M, 77))
  ok('fallback labelled estimated', last.kind === 'ok' && last.source === 'estimated')
  ok('estimated speed ~10', Math.abs(last.speedMs - 10) < 0.5)
}
{ // unrealistic jump: 10 -> 100 m/s in 1 s is rejected
  const p = new GpsProcessor()
  p.process(fix(0, 26, 77, { rawSpeed: 10 })); p.process(fix(1, 26 + 10 * M, 77, { rawSpeed: 10 }))
  const r = p.process(fix(2, 26 + 20 * M, 77, { rawSpeed: 100 }))
  ok('speed jump rejected', r.kind === 'outlier')
}
{ // low accuracy not used
  const p = new GpsProcessor()
  ok('low accuracy rejected', p.process(fix(0, 26, 77, { accuracy: 200 })).kind === 'low-accuracy')
}
{ // long gap is not counted as time/distance
  const p = new GpsProcessor()
  p.process(fix(0, 26, 77, { rawSpeed: 10 })); p.process(fix(60, 26 + 600 * M, 77, { rawSpeed: 10 }))
  const s = p.stats()
  ok('60s gap not counted', s.movingMs === 0 && s.distanceM === 0)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
