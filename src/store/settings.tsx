import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { db } from '../db/schema'
import { THEMES } from '../ui/themes'
import { tripManager } from './trip'
import { alertController } from './alerts'
import {
  DEFAULT_STORED, alertConfigFrom, applyPatch, flatten, normalizeSettings,
  type AppSettings, type StoredSettings,
} from './settingsModel'

export { GAUGE_RANGES, PROFILE_LABEL, PROFILES } from './settingsModel'
export type { GaugeRange, AppSettings, LimitMode, Sensitivity, RepeatSec } from './settingsModel'

interface Ctx {
  settings: AppSettings
  ready: boolean
  /** Profile-specific keys (theme, range, units) apply to the active profile. */
  update: (patch: Partial<AppSettings>) => void
  /** Re-reads settings from the database (after a restore or reset). */
  reload: () => Promise<void>
}

const SettingsContext = createContext<Ctx | null>(null)
const KEY = 'app'
const THEME_IDS = THEMES.map((t) => t.id)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredSettings>(DEFAULT_STORED)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    db.settings
      .get(KEY)
      .then((row) => {
        if (alive && row) setStored(normalizeSettings(row.value, THEME_IDS))
      })
      .catch((e) => console.error('Settings load failed', e))
      .finally(() => alive && setReady(true))
    return () => {
      alive = false
    }
  }, [])

  const settings = useMemo(() => flatten(stored), [stored])

  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme
  }, [settings.theme])

  useEffect(() => {
    tripManager.setAutoPause(settings.autoPause)
  }, [settings.autoPause])

  useEffect(() => {
    alertController.setConfig(alertConfigFrom(settings), settings.speedUnit)
  }, [settings.limitMode, settings.limitsKmh, settings.alerts, settings.speedUnit])

  const reload = async () => {
    try {
      const row = await db.settings.get(KEY)
      setStored(row ? normalizeSettings(row.value, THEME_IDS) : DEFAULT_STORED)
    } catch (e) {
      console.error('Settings reload failed', e)
    }
  }

  const update = (patch: Partial<AppSettings>) => {
    setStored((prev) => {
      const next = applyPatch(prev, patch)
      db.settings.put({ key: KEY, value: next }).catch((e) => console.error('Settings save failed', e))
      return next
    })
  }

  return <SettingsContext.Provider value={{ settings, ready, update, reload }}>{children}</SettingsContext.Provider>
}

export function useSettings(): Ctx {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings must be used inside SettingsProvider')
  return ctx
}
