// Run: node --experimental-strip-types scripts/settings-selftest.ts   (Node 22.6+)
import { normalizeSettings, flatten, applyPatch, DEFAULT_STORED } from '../src/store/settingsModel.ts'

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
console.log(fails === 0 ? 'ALL PASSED' : `${fails} FAILED`)
process.exit(fails ? 1 : 0)
