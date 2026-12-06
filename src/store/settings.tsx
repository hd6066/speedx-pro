import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { db } from '../db/schema'
import type { SpeedUnit, DistanceUnit, TempUnit } from '../core/units/units'
import type { VehicleProfile } from '../core/trip/types'
import { THEMES, DEFAULT_THEME_ID } from '../ui/themes'

export type GaugeRange = 'S' | 'M' | 'L' | 'XL'

/** Gauge maximum per speed unit (values are in that unit). */
export const GAUGE_RANGES: Record<SpeedUnit, Record<GaugeRange, number>> = {
  kmh: { S: 120, M: 180, L: 240, XL: 300 },
  mph: { S: 80, M: 120, L: 160, XL: 200 },
  knots: { S: 60, M: 100, L: 140, XL: 180 },
}

export interface AppSettings {
  profile: VehicleProfile
  speedUnit: SpeedUnit
  distanceUnit: DistanceUnit
  tempUnit: TempUnit
  theme: string
  gaugeRange: GaugeRange
}

export const DEFAULT_SETTINGS: AppSettings = {
  profile: 'car',
  speedUnit: 'kmh',
  distanceUnit: 'km',
  tempUnit: 'c',
  theme: DEFAULT_THEME_ID,
  gaugeRange: 'M',
}

interface Ctx {
  settings: AppSettings
  ready: boolean
  update: (patch: Partial<AppSettings>) => void
}

const SettingsContext = createContext<Ctx | null>(null)
const KEY = 'app'

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    db.settings
      .get(KEY)
      .then((row) => {
        if (alive && row) {
          const merged = { ...DEFAULT_SETTINGS, ...(row.value as Partial<AppSettings>) }
          if (!THEMES.some((t) => t.id === merged.theme)) merged.theme = DEFAULT_THEME_ID
          setSettings(merged)
        }
      })
      .catch((e) => console.error('Settings load failed', e))
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  const update = (patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch }
      db.settings.put({ key: KEY, value: next }).catch((e) => console.error('Settings save failed', e))
      return next
    })
  }

  return <SettingsContext.Provider value={{ settings, ready, update }}>{children}</SettingsContext.Provider>
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
