// Run: node --experimental-strip-types scripts/alerts-selftest.ts   (Node 22.6+)
import { AlertEvaluator, type AlertConfig } from '../src/core/alerts/evaluator.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }

const KMH = 1 / 3.6
const cfg = (o: Partial<AlertConfig> = {}): AlertConfig => ({
  enabled: true, limitMs: 80 * KMH, thresholdMs: 84 * KMH, repeatMs: 10_000, audio: true, voice: false, vibration: false, ...o,
})
/** Runs 1 Hz samples at the given speeds (km/h); returns the seconds at which an alert fired. */
function run(ev: AlertEvaluator, c: AlertConfig, speeds: number[], t0 = 0): number[] {
  const fired: number[] = []
  speeds.forEach((v, i) => { if (ev.sample(c, v * KMH, 1000, t0 + i * 1000).fire) fired.push(i) })
  return fired
}

{ // single spike does not alert
  const ev = new AlertEvaluator()
  ok('one-sample spike -> no alert', run(ev, cfg(), [70, 95, 70, 70]).length === 0)
}
{ // sustained over-speed fires once after 2 s, then every 10 s, not on every update
  const ev = new AlertEvaluator()
  const fired = run(ev, cfg(), Array(25).fill(90))
  ok('first alert after 2 s', fired[0] === 2)
  ok('repeats every 10 s', fired.join(',') === '2,12,22')
}
{ // at or below threshold: nothing
  const ev = new AlertEvaluator()
  ok('exactly at threshold -> no alert', run(ev, cfg(), Array(10).fill(84)).length === 0)
}
{ // hysteresis: small dip does not end the episode (no new first-alert delay)
  const ev = new AlertEvaluator()
  run(ev, cfg(), [90, 90, 90, 90])
  ev.sample(cfg(), 83 * KMH, 1000, 4000)           // 83 km/h is above 97% of 84, still same episode
  ok('small dip stays in episode', ev.isOver)
  ev.sample(cfg(), 70 * KMH, 1000, 5000)
  ok('clear drop ends episode', !ev.isOver && ev.totals().episodeMs === 0)
}
{ // new episode alerts again after dropping below
  const ev = new AlertEvaluator()
  const a = run(ev, cfg(), [90, 90, 90, 70, 90, 90, 90])
  ok('alerts again in a new episode', a.join(',') === '2,6')
}
{ // duration tracking
  const ev = new AlertEvaluator()
  run(ev, cfg(), [90, 90, 90, 90, 90])
  ok('episode time', ev.totals().episodeMs === 5000)
  run(ev, cfg(), [70], 5000)
  run(ev, cfg(), [90, 90], 6000)
  ok('total accumulates across episodes', ev.totals().totalMs === 7000 && ev.totals().episodeMs === 2000)
  ev.resetTotals()
  ok('reset clears totals', ev.totals().totalMs === 0 && ev.totals().episodeMs === 0)
}
{ // disabled
  const ev = new AlertEvaluator()
  ok('disabled -> never fires', run(ev, cfg({ enabled: false }), Array(10).fill(120)).length === 0)
  ok('disabled -> no tracking', ev.totals().totalMs === 0)
}
{ // endEpisode (GPS lost) keeps totals but restarts the 2 s wait
  const ev = new AlertEvaluator()
  run(ev, cfg(), [90, 90, 90])
  ev.endEpisode()
  ok('GPS loss keeps total', ev.totals().totalMs === 3000 && ev.totals().episodeMs === 0)
  ok('after loss, waits sustain time again', run(ev, cfg(), [90, 90, 90], 10_000).join(',') === '2')
}
{ // bad input
  const ev = new AlertEvaluator()
  ok('NaN speed ignored', ev.sample(cfg(), NaN, 1000, 0).over === false)
  ok('zero threshold ignored', ev.sample(cfg({ thresholdMs: 0 }), 50, 1000, 0).over === false)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
