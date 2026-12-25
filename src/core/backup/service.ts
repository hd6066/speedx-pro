import { db } from '../../db/schema'
import { THEMES } from '../../ui/themes'
import { exportFile } from '../export/save'
import { fmtDate } from '../export/fmt'
import { buildBackup, planMerge, tripKey, type ParsedBackup } from './format'
import { normalizeSettings } from '../../store/settingsModel'

const SETTINGS_KEY = 'app'
const DRAFT_KEY = 'activeTripDraft'
const META_KEY = 'backupMeta'
const THEME_IDS = THEMES.map((t) => t.id)

export const themeIds = THEME_IDS

export async function getLastBackupAt(): Promise<number | null> {
  const row = await db.settings.get(META_KEY)
  const v = (row?.value as { lastBackupAt?: unknown } | undefined)?.lastBackupAt
  return typeof v === 'number' ? v : null
}

/** Writes all trips and settings to a file and opens the share sheet (or downloads it in a browser). */
export async function exportBackup(appVersion: string): Promise<{ how: 'shared' | 'downloaded'; trips: number }> {
  const [trips, settingsRow] = await Promise.all([db.trips.toArray(), db.settings.get(SETTINGS_KEY)])
  const file = buildBackup(settingsRow?.value ?? null, trips, appVersion, Date.now(), THEME_IDS)
  const how = await exportFile(`speedx-backup-${fmtDate(Date.now())}.json`, 'application/json', JSON.stringify(file))
  await db.settings.put({ key: META_KEY, value: { lastBackupAt: Date.now() } })
  return { how, trips: trips.length }
}

export type RestoreMode = 'merge' | 'replace'

/**
 * merge: adds trips that are not already here, leaves everything else alone.
 * replace: removes all current trips, then restores the backup's trips and settings.
 * Everything happens in one transaction, so a failure leaves the old data untouched.
 */
export async function restoreBackup(b: ParsedBackup, mode: RestoreMode): Promise<{ added: number; duplicates: number; settingsRestored: boolean }> {
  return db.transaction('rw', db.trips, db.settings, async () => {
    if (mode === 'replace') {
      await db.trips.clear()
      await db.trips.bulkAdd(b.trips)
      await db.settings.delete(DRAFT_KEY)
      if (b.settings) await db.settings.put({ key: SETTINGS_KEY, value: b.settings })
      return { added: b.trips.length, duplicates: 0, settingsRestored: b.settings !== null }
    }
    const existing = await db.trips.toArray()
    const plan = planMerge(new Set(existing.map(tripKey)), b.trips)
    await db.trips.bulkAdd(plan.toAdd)
    return { added: plan.toAdd.length, duplicates: plan.duplicates, settingsRestored: false }
  })
}

export async function countTrips(): Promise<number> {
  return db.trips.count()
}

export async function deleteAllTrips(): Promise<number> {
  const n = await db.trips.count()
  await db.trips.clear()
  return n
}

/** Removes trips, settings, the unsaved-trip draft and backup info. The app starts fresh. */
export async function resetEverything(): Promise<void> {
  await db.transaction('rw', db.trips, db.settings, async () => {
    await db.trips.clear()
    await db.settings.clear()
  })
}

export interface StorageInfo {
  usageBytes: number | null
  quotaBytes: number | null
  persisted: boolean | null
}

export async function getStorageInfo(): Promise<StorageInfo> {
  const s = typeof navigator !== 'undefined' ? navigator.storage : undefined
  try {
    const est = s?.estimate ? await s.estimate() : undefined
    return {
      usageBytes: est?.usage ?? null,
      quotaBytes: est?.quota ?? null,
      persisted: s?.persisted ? await s.persisted() : null,
    }
  } catch (e) {
    console.error('Storage info failed', e)
    return { usageBytes: null, quotaBytes: null, persisted: null }
  }
}

/** Asks the system not to clear the app's data when the phone is low on space. */
export async function requestPersistence(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false
  } catch {
    return false
  }
}

export { normalizeSettings }
