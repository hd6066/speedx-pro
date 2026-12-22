// Run: node --experimental-strip-types scripts/settings-selftest.ts   (Node 22.6+)
import { normalizeSettings, flatten, applyPatch, alertConfigFrom, DEFAULT_STORED } from '../src/store/settingsModel.ts'

let fails = 0
const ok = (name: string, cond: boolean) => { console.log((cond ? 'PASS ' : 'FAIL ') + name); if (!cond) fails++ }
const THEMES = ['neon-blue', 'luxury-gold', 'sport-red', 'minimal-white']

ok('empty -> defaults', normalizeSettings(null, THEMES) === DEFAULT_STORED)
ok('garbage -> defaults', normalizeSettings('abc', THEMES) === DEFAULT_STORED)

{ // migrate old flat format (Phase 2-4)
  const s = normalizeSettings({ profile: 'bike', speedUnit: 'mph', distanceUnit: 'mi', tempUnit: 'f', theme: 'luxury-gold', gaugeRange: 'XL' }, THEMES)
  ok('migration keeps active profile', s.activeProfile === 'bike')
  ok('migration copies units to both profiles', s.profiles.car.speedUnit === 'mph' && s.profiles.bike.speedUnit === 'mph')
  ok('migration keeps theme', s.profiles.bike.theme === 'luxury-gold')
  ok('migration keeps global temp', s.tempUnit === 'f')
}
{ // bad values are replaced
  const s = normalizeSettings({ profile: 'boat', speedUnit: 'ms', theme: 'nope', gaugeRange: 'XXL' }, THEMES)
  ok('bad profile -> car', s.activeProfile === 'car')
  ok('bad unit -> kmh', s.profiles.car.speedUnit === 'kmh')
  ok('bad theme -> default', s.profiles.car.theme === 'neon-blue')
  ok('bad range -> default', s.profiles.car.gaugeRange === 'L')
}
{ // profiles are independent
  let s = DEFAULT_STORED
  s = applyPatch(s, { theme: 'luxury-gold', speedUnit: 'mph' })            // car
  s = applyPatch(s, { profile: 'bike' })
  ok('bike unaffected by car changes', s.profiles.bike.speedUnit === 'kmh' && s.profiles.bike.theme === 'sport-red')
  s = applyPatch(s, { gaugeRange: 'S' })
  ok('bike range changed', flatten(s).gaugeRange === 'S')
  s = applyPatch(s, { profile: 'car' })
  ok('car keeps its own settings', flatten(s).theme === 'luxury-gold' && flatten(s).speedUnit === 'mph' && flatten(s).gaugeRange === 'L')
  s = applyPatch(s, { tempUnit: 'f' })
  ok('temp is global', flatten(s).tempUnit === 'f' && flatten(applyPatch(s, { profile: 'bike' })).tempUnit === 'f')
}
{ // new format round trip
  const a = applyPatch(DEFAULT_STORED, { profile: 'bike', speedUnit: 'knots' })
  const b = normalizeSettings(JSON.parse(JSON.stringify(a)), THEMES)
  ok('round trip', JSON.stringify(a) === JSON.stringify(b))
  ok('limits default per profile', b.profiles.car.limitsKmh.highway === 100 && b.profiles.bike.limitsKmh.highway === 80)
}
{ // auto-pause is global and defaults off
  ok('autoPause default off', DEFAULT_STORED.autoPause === false)
  let s = applyPatch(DEFAULT_STORED, { autoPause: true })
  ok('autoPause on', flatten(s).autoPause === true)
  ok('autoPause shared by both profiles', flatten(applyPatch(s, { profile: 'bike' })).autoPause === true)
  ok('autoPause survives round trip', normalizeSettings(JSON.parse(JSON.stringify(s)), THEMES).autoPause === true)
  ok('old format -> autoPause off', normalizeSettings({ profile: 'car' }, THEMES).autoPause === false)
}
{ // speed alerts
  const d = flatten(DEFAULT_STORED)
  ok('alerts off by default', d.alerts.enabled === false)
  ok('car starts on city limit 50', d.limitMode === 'city' && d.limitsKmh.city === 50)
  let s = applyPatch(DEFAULT_STORED, { alerts: { ...d.alerts, enabled: true, sensitivity: 'low', repeatSec: 30 } })
  const c = alertConfigFrom(flatten(s))
  ok('config enabled + repeat', c.enabled && c.repeatMs === 30000)
  ok('threshold = limit + 10% for low sensitivity', Math.abs(c.thresholdMs - (50 / 3.6) * 1.1) < 1e-9)
  s = applyPatch(s, { limitMode: 'custom', limitsKmh: { ...flatten(s).limitsKmh, custom: 120 } })
  ok('custom limit used', Math.abs(alertConfigFrom(flatten(s)).limitMs - 120 / 3.6) < 1e-9)
  const bike = flatten(applyPatch(s, { profile: 'bike' }))
  ok('bike keeps its own limits', bike.limitMode === 'city' && bike.limitsKmh.city === 40)
  ok('alert settings shared by both profiles', bike.alerts.enabled === true)
  ok('alerts round trip', JSON.stringify(normalizeSettings(JSON.parse(JSON.stringify(s)), THEMES)) === JSON.stringify(s))
  const bad = normalizeSettings({ profiles: {}, alerts: { enabled: 'yes', repeatSec: 7, sensitivity: 'max' } }, THEMES)
  ok('bad alert values -> defaults', bad.alerts.enabled === false && bad.alerts.repeatSec === 10 && bad.alerts.sensitivity === 'medium')
  const old = normalizeSettings({ profiles: { car: { limitsKmh: { city: 30, highway: 90 } } } }, THEMES)
  ok('older limits keep values and gain custom', old.profiles.car.limitsKmh.city === 30 && old.profiles.car.limitsKmh.custom === 80)
}
{ // HUD settings
  const d = flatten(DEFAULT_STORED)
  ok('HUD defaults', d.hud.mirror === false && d.hud.color === 'theme' && d.hud.dim === 'high' && d.hud.extras === true)
  const s = applyPatch(DEFAULT_STORED, { hud: { ...d.hud, mirror: true, color: 'green', dim: 'low' } })
  ok('HUD change saved', flatten(s).hud.mirror === true && flatten(s).hud.color === 'green' && flatten(s).hud.dim === 'low')
  ok('HUD shared by both profiles', flatten(applyPatch(s, { profile: 'bike' })).hud.mirror === true)
  ok('HUD round trip', JSON.stringify(normalizeSettings(JSON.parse(JSON.stringify(s)), THEMES)) === JSON.stringify(s))
  const bad = normalizeSettings({ profiles: {}, hud: { mirror: 'yes', color: 'pink', dim: 'blinding' } }, THEMES)
  ok('bad HUD values -> defaults', bad.hud.mirror === false && bad.hud.color === 'theme' && bad.hud.dim === 'high')
  ok('old settings gain HUD defaults', normalizeSettings({ profile: 'car' }, THEMES).hud.extras === true)
}
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
