import type { SpeedUnit, DistanceUnit, TempUnit } from '../core/units/units'
import type { VehicleProfile } from '../core/trip/types'

export type GaugeRange = 'S' | 'M' | 'L' | 'XL'

/** Gauge maximum per speed unit (values are in that unit). */
export const GAUGE_RANGES: Record<SpeedUnit, Record<GaugeRange, number>> = {
  kmh: { S: 120, M: 180, L: 240, XL: 300 },
  mph: { S: 80, M: 120, L: 160, XL: 200 },
  knots: { S: 60, M: 100, L: 140, XL: 180 },
}

const SPEED_UNITS: SpeedUnit[] = ['kmh', 'mph', 'knots']
const DISTANCE_UNITS: DistanceUnit[] = ['km', 'mi', 'nm']
const TEMP_UNITS: TempUnit[] = ['c', 'f']
const RANGES: GaugeRange[] = ['S', 'M', 'L', 'XL']
export const PROFILES: VehicleProfile[] = ['car', 'bike']

export const PROFILE_LABEL: Record<VehicleProfile, string> = { car: 'Car', bike: 'Bike' }

/** Everything that can differ between Bike and Car. */
export interface ProfileSettings {
  theme: string
  gaugeRange: GaugeRange
  speedUnit: SpeedUnit
  distanceUnit: DistanceUnit
  /** Used by speed alerts in Phase 8 (always km/h here). Not shown in the UI yet. */
  limitsKmh: { city: number; highway: number }
}

export interface StoredSettings {
  activeProfile: VehicleProfile
  tempUnit: TempUnit
  autoPause: boolean
  profiles: Record<VehicleProfile, ProfileSettings>
}

/** Flat view used by the screens: active profile's values + global values. */
export interface AppSettings {
  profile: VehicleProfile
  tempUnit: TempUnit
  autoPause: boolean
  theme: string
  gaugeRange: GaugeRange
  speedUnit: SpeedUnit
  distanceUnit: DistanceUnit
}

export const DEFAULT_THEME_ID = 'neon-blue'

export const DEFAULT_PROFILES: Record<VehicleProfile, ProfileSettings> = {
  car: { theme: 'neon-blue', gaugeRange: 'L', speedUnit: 'kmh', distanceUnit: 'km', limitsKmh: { city: 50, highway: 100 } },
  bike: { theme: 'sport-red', gaugeRange: 'M', speedUnit: 'kmh', distanceUnit: 'km', limitsKmh: { city: 40, highway: 80 } },
}

export const DEFAULT_STORED: StoredSettings = {
  activeProfile: 'car',
  tempUnit: 'c',
  autoPause: false,
  profiles: DEFAULT_PROFILES,
}

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback)

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 400 ? v : fallback

function cleanProfile(raw: unknown, base: ProfileSettings, themeIds: readonly string[]): ProfileSettings {
  const r = (raw ?? {}) as Partial<ProfileSettings> & { limitsKmh?: Partial<ProfileSettings['limitsKmh']> }
  return {
    theme: pick(r.theme, themeIds, base.theme),
    gaugeRange: pick(r.gaugeRange, RANGES, base.gaugeRange),
    speedUnit: pick(r.speedUnit, SPEED_UNITS, base.speedUnit),
    distanceUnit: pick(r.distanceUnit, DISTANCE_UNITS, base.distanceUnit),
    limitsKmh: {
      city: num(r.limitsKmh?.city, base.limitsKmh.city),
      highway: num(r.limitsKmh?.highway, base.limitsKmh.highway),
    },
  }
}

/**
 * Turns whatever is stored (new format, Phase 2-4 flat format, or garbage) into valid settings.
 * Old flat settings are copied into BOTH profiles so nothing the user chose is lost.
 */
export function normalizeSettings(raw: unknown, themeIds: readonly string[]): StoredSettings {
  if (!raw || typeof raw !== 'object') return DEFAULT_STORED
  const r = raw as Record<string, unknown>

  if (r.profiles && typeof r.profiles === 'object') {
    const p = r.profiles as Record<string, unknown>
    return {
      activeProfile: pick(r.activeProfile, PROFILES, 'car'),
      tempUnit: pick(r.tempUnit, TEMP_UNITS, 'c'),
      autoPause: bool(r.autoPause, false),
      profiles: {
        car: cleanProfile(p.car, DEFAULT_PROFILES.car, themeIds),
        bike: cleanProfile(p.bike, DEFAULT_PROFILES.bike, themeIds),
      },
    }
  }

  // Old flat format: { profile, speedUnit, distanceUnit, tempUnit, theme, gaugeRange }
  const migrate = (base: ProfileSettings) =>
    cleanProfile({ theme: r.theme, gaugeRange: r.gaugeRange, speedUnit: r.speedUnit, distanceUnit: r.distanceUnit }, base, themeIds)
  return {
    activeProfile: pick(r.profile, PROFILES, 'car'),
    tempUnit: pick(r.tempUnit, TEMP_UNITS, 'c'),
    autoPause: bool(r.autoPause, false),
    profiles: { car: migrate(DEFAULT_PROFILES.car), bike: migrate(DEFAULT_PROFILES.bike) },
  }
}

export function flatten(s: StoredSettings): AppSettings {
  const p = s.profiles[s.activeProfile]
  return {
    profile: s.activeProfile,
    tempUnit: s.tempUnit,
    autoPause: s.autoPause,
    theme: p.theme,
    gaugeRange: p.gaugeRange,
    speedUnit: p.speedUnit,
    distanceUnit: p.distanceUnit,
  }
}

/** Profile-specific keys go to the active profile; the rest are global. */
export function applyPatch(s: StoredSettings, patch: Partial<AppSettings>): StoredSettings {
  const { profile, tempUnit, autoPause, ...own } = patch
  const active = profile ?? s.activeProfile
  const hasOwn = Object.keys(own).length > 0
  // A patch that also switches profile applies its profile keys to the profile being switched to.
  const profiles = hasOwn
    ? { ...s.profiles, [active]: { ...s.profiles[active], ...own } }
    : s.profiles
  return { activeProfile: active, tempUnit: tempUnit ?? s.tempUnit, autoPause: autoPause ?? s.autoPause, profiles }
}
