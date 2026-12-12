// Run: node --experimental-strip-types scripts/trip-selftest.ts   (Node 22.6+)
import { TripRecorder, type TripSample } from '../src/core/trip/recorder.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const M = 1 / 111320
const T0 = 1_700_000_000_000

/** A moving 1 s sample at 10 m/s, i seconds after T0. */
const mv = (i: number, lat = 26 + i * 10 * M): TripSample => ({ t: T0 + i * 1000, lat, lng: 77, speedMs: 10, moving: true, dtMs: 1000, distM: 10 })
/** A stopped 1 s sample. */
const st = (i: number): TripSample => ({ t: T0 + i * 1000, lat: 26, lng: 77, speedMs: 0, moving: false, dtMs: 1000, distM: 0 })

{ // lifecycle
  const r = new TripRecorder()
  ok('pause while idle ignored', r.pause(T0) === false && r.state === 'idle')
  ok('stop while idle ignored', r.stop(T0) === false)
  ok('start', r.start('bike', T0) && r.state === 'running')
  ok('start twice ignored', r.start('car', T0) === false)
  ok('pause', r.pause(T0 + 1000) && r.state === 'paused')
  ok('resume', r.resume(T0 + 4000) && r.state === 'running')
  ok('pausedMs counted', r.snapshot().pausedMs === 3000)
  ok('stop', r.stop(T0 + 5000) && r.state === 'finished')
  ok('toTrip has profile', r.toTrip()?.profile === 'bike')
  r.reset()
  ok('reset -> idle', r.state === 'idle' && r.toTrip() === null)
}
{ // stats
  const r = new TripRecorder()
  r.start('car', T0)
  for (let i = 0; i < 20; i++) r.onSample(mv(i))
  for (let i = 20; i < 25; i++) r.onSample(st(i))
  const s = r.snapshot()
  ok('distance 200 m', s.distanceM === 200)
  ok('moving 20 s, stopped 5 s', s.movingMs === 20000 && s.stoppedMs === 5000)
  ok('max speed', s.maxSpeedMs === 10)
  ok('avg speed 10 m/s', s.avgSpeedMs !== null && Math.abs(s.avgSpeedMs - 10) < 0.01)
}
{ // manual pause ignores samples, and is not undone by movement
  const r = new TripRecorder()
  r.autoPause = true
  r.start('car', T0)
  r.onSample(mv(0)); r.pause(T0 + 1000)
  for (let i = 1; i < 10; i++) r.onSample(mv(i))
  ok('samples ignored while paused', r.snapshot().distanceM === 10)
  ok('manual pause stays paused', r.state === 'paused')
}
{ // auto-pause and auto-resume
  const r = new TripRecorder()
  r.autoPause = true
  r.start('car', T0)
  for (let i = 0; i < 5; i++) r.onSample(mv(i))
  for (let i = 5; i < 14; i++) r.onSample(st(i))
  ok('not paused before 10 s stop', r.state === 'running')
  r.onSample(st(14))
  ok('auto-paused after 10 s stop', r.state === 'paused' && r.snapshot().pauseReason === 'auto')
  const dist = r.snapshot().distanceM
  r.onSample(st(15))
  ok('stopped samples ignored while auto-paused', r.snapshot().stoppedMs === 10000)
  r.onSample(mv(20))
  ok('auto-resumes when moving', r.state === 'running' && r.snapshot().distanceM === dist + 10)
  ok('auto-pause time recorded', r.snapshot().pausedMs === 6000)
}
{ // auto-pause off: never pauses
  const r = new TripRecorder()
  r.start('car', T0)
  for (let i = 0; i < 60; i++) r.onSample(st(i))
  ok('no auto-pause when disabled', r.state === 'running' && r.snapshot().stoppedMs === 60000)
}
{ // over-speed time
  const r = new TripRecorder()
  r.start('car', T0)
  for (let i = 0; i < 10; i++) r.onSample({ ...mv(i), over: i >= 6 })
  r.onSample({ ...st(10), over: true })   // stopped samples never count as over-speed
  ok('over-speed time counted while moving', r.snapshot().overspeedMs === 4000)
  r.stop(T0 + 11_000)
  ok('over-speed saved with trip', r.toTrip()?.overspeedMs === 4000)
  const r2 = new TripRecorder()
  r2.restore(JSON.parse(JSON.stringify(r.exportDraft())), T0 + 12_000)
  ok('over-speed restored from draft', r2.snapshot().overspeedMs === 4000)
}
{ // route thinning
  const r = new TripRecorder()
  r.start('car', T0)
  for (let i = 0; i < 100; i++) r.onSample({ ...mv(i, 26 + i * 1 * M), distM: 1 })   // 1 m per second
  const n = r.snapshot().route.length
  ok('route thinned (about 1 point / 8 m)', n >= 10 && n <= 16)
}
{ // draft round trip + recovery
  const r = new TripRecorder()
  r.start('bike', T0)
  for (let i = 0; i < 10; i++) r.onSample(mv(i))
  const draft = JSON.parse(JSON.stringify(r.exportDraft()))
  const r2 = new TripRecorder()
  r2.restore(draft, T0 + 60_000)
  ok('running trip restores as paused', r2.state === 'paused' && r2.snapshot().distanceM === 100)
  ok('profile restored', r2.snapshot().profile === 'bike')
  r2.resume(T0 + 90_000)
  ok('downtime counted as paused', r2.snapshot().pausedMs === 30_000)
  const r3 = new TripRecorder()
  r.stop(T0 + 11_000)
  r3.restore(JSON.parse(JSON.stringify(r.exportDraft())), T0 + 12_000)
  ok('finished trip restores as finished', r3.state === 'finished' && r3.toTrip() !== null)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
