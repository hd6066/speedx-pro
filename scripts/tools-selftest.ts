// Run: node --experimental-strip-types scripts/tools-selftest.ts   (Node 22.6+)
import { compassHeading, smoothAngle } from '../src/core/compass/heading.ts'
import { AltitudeTracker } from '../src/core/gps/altitude.ts'
import { LiveRoute } from '../src/core/gps/liveRoute.ts'
import { FixStats, accuracyLabel, signalLevel } from '../src/core/gps/fixstats.ts'
import { formatLat, formatLng, coordText } from '../src/core/gps/format.ts'
import { SpeedHistory, HISTORY_WINDOW_MS } from '../src/core/gps/history.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const near = (a: number | null, b: number, eps = 0.5) => a !== null && Math.abs(((a - b + 540) % 360) - 180) < eps
const M = 1 / 111320

// Compass: phone flat on a table, top of phone pointing north/west/east/south
ok('flat, alpha 0 -> north', near(compassHeading(0, 0, 0), 0))
ok('flat, alpha 90 -> west (270)', near(compassHeading(90, 0, 0), 270))
ok('flat, alpha 270 -> east (90)', near(compassHeading(270, 0, 0), 90))
ok('flat, alpha 180 -> south', near(compassHeading(180, 0, 0), 180))
// Phone held upright (portrait), back camera facing the direction
ok('upright, alpha 0 -> north', near(compassHeading(0, 90, 0), 0))
ok('upright, alpha 90 -> west', near(compassHeading(90, 90, 0), 270))
ok('upright, alpha 270 -> east', near(compassHeading(270, 90, 0), 90))
ok('slight tilt flat still works', near(compassHeading(90, 10, 5), 270, 3))
ok('bad input -> null', compassHeading(NaN, 0, 0) === null)
ok('smooth wraps 359 -> 1 through 0', near(smoothAngle(359, 1, 0.5), 0, 0.01))
ok('smooth 10 -> 350 goes backwards', near(smoothAngle(10, 350, 0.5), 0, 0.01))
ok('smooth k=1 jumps', near(smoothAngle(10, 200, 1), 200, 0.01))

// Altitude
{
  const a = new AltitudeTracker()
  ok('empty', a.stats().current === null && a.stats().ascent === 0)
  ;[100, 101, 99.5, 100.4, 100.2].forEach((v) => a.feed(v))   // jitter only
  ok('jitter under 3 m is not climbing', a.stats().ascent === 0 && a.stats().descent === 0)
  ;[104, 110, 108, 103].forEach((v) => a.feed(v))
  const s = a.stats()
  ok('ascent counted', Math.abs(s.ascent - 10) < 1e-9)
  ok('descent counted', Math.abs(s.descent - 7) < 1e-9)
  ok('min / max / current', s.min === 99.5 && s.max === 110 && s.current === 103)
  a.feed(NaN)
  ok('NaN ignored', a.stats().current === 103)
  a.reset()
  ok('reset', a.stats().current === null && a.stats().max === null)
}
// Live route
{
  const r = new LiveRoute()
  for (let i = 0; i < 50; i++) r.add(26 + (i % 2) * 2 * M, 77)          // 2 m jitter
  ok('jitter adds one point only', r.points().length === 1)
  for (let i = 1; i <= 10; i++) r.add(26 + i * 20 * M, 77)               // 20 m steps
  ok('moving adds points', r.points().length === 11)
  ok('length ~200 m', Math.abs(r.lengthM() - 200) < 3)
  const big = new LiveRoute()
  for (let i = 0; i < 5000; i++) big.add(26 + i * 10 * M, 77)
  ok('route size is capped', big.points().length <= 2001)
  const last = big.points()[big.points().length - 1]
  ok('newest point kept after trimming', Math.abs(last.lat - (26 + 4999 * 10 * M)) < 1e-9)
  big.clear()
  ok('clear', big.points().length === 0 && big.lengthM() === 0)
}
// Fix statistics
{
  const f = new FixStats()
  for (let i = 0; i < 12; i++) f.record(1_000_000 + i * 1000, i === 3 ? 120 : 6, 5_000_000 + i * 1000)
  const v = f.view()
  ok('total and poor counts', v.total === 12 && v.poor === 1)
  ok('1 s interval', v.avgIntervalMs === 1000)
  ok('last fix time', v.lastFixAt === 5_011_000)
  ok('average accuracy over the last 10 fixes (includes the one 120 m fix)', v.avgAccuracyM !== null && Math.abs(v.avgAccuracyM - 17.4) < 1e-9)
  for (let i = 12; i < 22; i++) f.record(1_000_000 + i * 1000, 6, 5_000_000 + i * 1000)
  ok('old poor fix leaves the 10-fix window', Math.abs((f.view().avgAccuracyM ?? 0) - 6) < 1e-9 && f.view().poor === 1)
  f.reset()
  ok('reset', f.view().total === 0 && f.view().avgIntervalMs === null)
  ok('labels', accuracyLabel(3) === 'Excellent' && accuracyLabel(8) === 'Good' && accuracyLabel(20) === 'Fair' && accuracyLabel(60) === 'Poor' && accuracyLabel(null) === '--')
}
{ // coordinate text
  ok('lat north', formatLat(26.1234567) === '26.123457° N')
  ok('lat south', formatLat(-33.5) === '33.500000° S')
  ok('lng east/west', formatLng(77.2) === '77.200000° E' && formatLng(-0.1278) === '0.127800° W')
  ok('plain coords for maps apps', coordText(26.1234567, -77.5) === '26.123457, -77.500000')
}
{ // speed history for the trace
  const h = new SpeedHistory()
  for (let i = 0; i < 200; i++) h.add(1_000_000 + i * 1000, i)
  ok('keeps only the last 90 s', h.points().length === HISTORY_WINDOW_MS / 1000 + 1)
  ok('newest sample kept', h.points()[h.points().length - 1].speedMs === 199)
  h.add(1_000_000, 5)
  ok('old/duplicate timestamps ignored', h.points()[h.points().length - 1].speedMs === 199)
  h.add(5_000_000, NaN)
  ok('NaN ignored', h.points().length === HISTORY_WINDOW_MS / 1000 + 1)
  h.clear()
  ok('clear', h.points().length === 0)
}
{ // signal bars
  ok('no GPS -> 0 bars', signalLevel(false, 3) === 0 && signalLevel(true, null) === 0)
  ok('bars by accuracy', signalLevel(true, 4) === 4 && signalLevel(true, 8) === 3 && signalLevel(true, 20) === 2 && signalLevel(true, 40) === 1 && signalLevel(true, 80) === 0)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
