import type { SpeedUnit, DistanceUnit, TempUnit } from '../core/units/units'
import type { VehicleProfile } from '../core/trip/types'
import type { AlertConfig } from '../core/alerts/evaluator'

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

export type LimitMode = 'city' | 'highway' | 'custom'
export type Sensitivity = 'high' | 'medium' | 'low'
export type RepeatSec = 5 | 10 | 30 | 60

export interface AlertSettings {
  enabled: boolean
  audio: boolean
  voice: boolean
  vibration: boolean
  repeatSec: RepeatSec
  sensitivity: Sensitivity
}

/** How far above the limit the speed must be before alerts start. */
export const SENSITIVITY_MARGIN: Record<Sensitivity, number> = { high: 0, medium: 0.05, low: 0.1 }

export const DEFAULT_ALERTS: AlertSettings = {
  enabled: false, audio: true, voice: false, vibration: true, repeatSec: 10, sensitivity: 'medium',
}

export type HudColor = 'theme' | 'white' | 'green' | 'amber' | 'red'
export type HudDim = 'high' | 'medium' | 'low'

export interface HudSettings {
  /** Flip the display left-to-right so it reads correctly when reflected in the windshield */
  mirror: boolean
  color: HudColor
  /** Screen content brightness. Lower = less glare at night and less power on OLED screens. */
  dim: HudDim
  /** Show limit and heading under the speed */
  extras: boolean
}

export const DEFAULT_HUD: HudSettings = { mirror: false, color: 'theme', dim: 'high', extras: true }

export const HUD_COLORS: HudColor[] = ['theme', 'white', 'green', 'amber', 'red']
export const HUD_DIMS: HudDim[] = ['high', 'medium', 'low']
export const HUD_DIM_OPACITY: Record<HudDim, number> = { high: 1, medium: 0.7, low: 0.45 }

const LIMIT_MODES: LimitMode[] = ['city', 'highway', 'custom']
const SENSITIVITIES: Sensitivity[] = ['high', 'medium', 'low']
const REPEATS: RepeatSec[] = [5, 10, 30, 60]

export interface Limits {
  city: number
  highway: number
  custom: number
}

/** Everything that can differ between Bike and Car. */
export interface ProfileSettings {
  theme: string
  gaugeRange: GaugeRange
  speedUnit: SpeedUnit
  distanceUnit: DistanceUnit
  /** Which speed limit is active for this vehicle */
  limitMode: LimitMode
  /** Speed limits in km/h, whatever unit is shown on screen */
  limitsKmh: Limits
}

export interface StoredSettings {
  activeProfile: VehicleProfile
  tempUnit: TempUnit
  autoPause: boolean
  alerts: AlertSettings
  hud: HudSettings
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
  limitMode: LimitMode
  limitsKmh: Limits
  alerts: AlertSettings
  hud: HudSettings
}

export const DEFAULT_THEME_ID = 'neon-blue'

export const DEFAULT_PROFILES: Record<VehicleProfile, ProfileSettings> = {
  car: { theme: 'neon-blue', gaugeRange: 'L', speedUnit: 'kmh', distanceUnit: 'km', limitMode: 'city', limitsKmh: { city: 50, highway: 100, custom: 80 } },
  bike: { theme: 'sport-red', gaugeRange: 'M', speedUnit: 'kmh', distanceUnit: 'km', limitMode: 'city', limitsKmh: { city: 40, highway: 80, custom: 60 } },
}

export const DEFAULT_STORED: StoredSettings = {
  activeProfile: 'car',
  tempUnit: 'c',
  autoPause: false,
  alerts: DEFAULT_ALERTS,
  hud: DEFAULT_HUD,
  profiles: DEFAULT_PROFILES,
}

const pick = <T extends string>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'string' && (allowed as readonly string[]).includes(v) ? (v as T) : fallback

const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback)

const pickNum = <T extends number>(v: unknown, allowed: readonly T[], fallback: T): T =>
  typeof v === 'number' && (allowed as readonly number[]).includes(v) ? (v as T) : fallback

function cleanAlerts(raw: unknown): AlertSettings {
  const r = (raw ?? {}) as Partial<AlertSettings>
  const d = DEFAULT_ALERTS
  return {
    enabled: bool(r.enabled, d.enabled),
    audio: bool(r.audio, d.audio),
    voice: bool(r.voice, d.voice),
    vibration: bool(r.vibration, d.vibration),
    repeatSec: pickNum(r.repeatSec, REPEATS, d.repeatSec),
    sensitivity: pick(r.sensitivity, SENSITIVITIES, d.sensitivity),
  }
}

function cleanHud(raw: unknown): HudSettings {
  const r = (raw ?? {}) as Partial<HudSettings>
  const d = DEFAULT_HUD
  return {
    mirror: bool(r.mirror, d.mirror),
    color: pick(r.color, HUD_COLORS, d.color),
    dim: pick(r.dim, HUD_DIMS, d.dim),
    extras: bool(r.extras, d.extras),
  }
}

const num = (v: unknown, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 400 ? v : fallback

function cleanProfile(raw: unknown, base: ProfileSettings, themeIds: readonly string[]): ProfileSettings {
  const r = (raw ?? {}) as Partial<ProfileSettings> & { limitsKmh?: Partial<Limits> }
  return {
    theme: pick(r.theme, themeIds, base.theme),
    gaugeRange: pick(r.gaugeRange, RANGES, base.gaugeRange),
    speedUnit: pick(r.speedUnit, SPEED_UNITS, base.speedUnit),
    distanceUnit: pick(r.distanceUnit, DISTANCE_UNITS, base.distanceUnit),
    limitMode: pick(r.limitMode, LIMIT_MODES, base.limitMode),
    limitsKmh: {
      city: num(r.limitsKmh?.city, base.limitsKmh.city),
      highway: num(r.limitsKmh?.highway, base.limitsKmh.highway),
      custom: num(r.limitsKmh?.custom, base.limitsKmh.custom),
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
      alerts: cleanAlerts(r.alerts),
      hud: cleanHud(r.hud),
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
    alerts: cleanAlerts(r.alerts),
    hud: cleanHud(r.hud),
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
    limitMode: p.limitMode,
    limitsKmh: p.limitsKmh,
    alerts: s.alerts,
    hud: s.hud,
  }
}

/** Profile-specific keys go to the active profile; the rest are global. */
export function applyPatch(s: StoredSettings, patch: Partial<AppSettings>): StoredSettings {
  const { profile, tempUnit, autoPause, alerts, hud, ...own } = patch
  const active = profile ?? s.activeProfile
  const hasOwn = Object.keys(own).length > 0
  // A patch that also switches profile applies its profile keys to the profile being switched to.
  const profiles = hasOwn
    ? { ...s.profiles, [active]: { ...s.profiles[active], ...own } }
    : s.profiles
  return { activeProfile: active, tempUnit: tempUnit ?? s.tempUnit, autoPause: autoPause ?? s.autoPause, alerts: alerts ?? s.alerts, hud: hud ?? s.hud, profiles }
}

/** The numbers the alert engine needs, for the active vehicle and limit. */
export function alertConfigFrom(a: Pick<AppSettings, 'limitMode' | 'limitsKmh' | 'alerts'>): AlertConfig {
  const limitMs = a.limitsKmh[a.limitMode] / 3.6
  return {
    enabled: a.alerts.enabled,
    limitMs,
    thresholdMs: limitMs * (1 + SENSITIVITY_MARGIN[a.alerts.sensitivity]),
    repeatMs: a.alerts.repeatSec * 1000,
    audio: a.alerts.audio,
    voice: a.alerts.voice,
    vibration: a.alerts.vibration,
  }
}
