import type { RoutePoint, Trip, VehicleProfile } from '../trip/types'
import { normalizeSettings, type StoredSettings } from '../../store/settingsModel.ts'

export const BACKUP_FORMAT = 'speedx-pro-backup'
export const BACKUP_VERSION = 1

export const BACKUP_LIMITS = {
  MAX_TEXT_CHARS: 80_000_000,
  MAX_TRIPS: 20_000,
  MAX_ROUTE_POINTS: 100_000,
} as const

export type BackupTrip = Omit<Trip, 'id'>

export interface BackupFile {
  format: typeof BACKUP_FORMAT
  version: number
  app: string
  exportedAt: string
  settings: StoredSettings | null
  trips: BackupTrip[]
}

export type BackupError = 'not-json' | 'not-backup' | 'too-new' | 'too-big'

export interface ParsedBackup {
  app: string
  exportedAt: string
  settings: StoredSettings | null
  trips: BackupTrip[]
  skippedTrips: number    // trips that were damaged or had impossible values
  droppedPoints: number   // damaged GPS points removed from otherwise good trips
}

export type ParseResult = { ok: true; backup: ParsedBackup } | { ok: false; reason: BackupError }

/** Builds the file content. Trip ids are left out: the app gives new ones when restoring. */
export function buildBackup(settingsRaw: unknown | null, trips: readonly Trip[], appVersion: string, now: number, themeIds: readonly string[]): BackupFile {
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: appVersion,
    exportedAt: new Date(now).toISOString(),
    settings: settingsRaw == null ? null : normalizeSettings(settingsRaw, themeIds),
    trips: trips.map(({ id: _id, ...rest }) => rest),
  }
}

const MIN_TIME = 946_684_800_000    // year 2000
const MAX_TIME = 4_102_444_800_000  // year 2100
const MS_CAP = 1e10                 // about 115 days

const num = (v: unknown, min: number, max: number): number | null =>
  typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max ? v : null

function cleanPoint(p: unknown): RoutePoint | null {
  const r = (p ?? {}) as Record<string, unknown>
  const lat = num(r.lat, -90, 90), lng = num(r.lng, -180, 180), t = num(r.t, MIN_TIME, MAX_TIME), speedMs = num(r.speedMs, 0, 200)
  if (lat === null || lng === null || t === null || speedMs === null) return null
  return { lat, lng, t, speedMs }
}

function cleanTrip(raw: unknown): { trip: BackupTrip; dropped: number } | null {
  const r = (raw ?? {}) as Record<string, unknown>
  const profile: VehicleProfile | null = r.profile === 'bike' || r.profile === 'car' ? r.profile : null
  const startedAt = num(r.startedAt, MIN_TIME, MAX_TIME)
  const endedAt = num(r.endedAt, MIN_TIME, MAX_TIME)
  const distanceM = num(r.distanceM, 0, 5e7)
  const movingMs = num(r.movingMs, 0, MS_CAP)
  const stoppedMs = num(r.stoppedMs, 0, MS_CAP)
  const pausedMs = num(r.pausedMs, 0, MS_CAP)
  const maxSpeedMs = num(r.maxSpeedMs, 0, 200)
  const avgSpeedMs = num(r.avgSpeedMs, 0, 200)
  if (!profile || startedAt === null || endedAt === null || endedAt < startedAt) return null
  if ([distanceM, movingMs, stoppedMs, pausedMs, maxSpeedMs, avgSpeedMs].some((v) => v === null)) return null

  const rawRoute = Array.isArray(r.route) ? r.route : []
  if (rawRoute.length > BACKUP_LIMITS.MAX_ROUTE_POINTS) return null
  const route: RoutePoint[] = []
  for (const p of rawRoute) {
    const c = cleanPoint(p)
    if (c) route.push(c)
  }
  const trip: BackupTrip = {
    profile, startedAt, endedAt, distanceM: distanceM!, movingMs: movingMs!, stoppedMs: stoppedMs!, pausedMs: pausedMs!,
    maxSpeedMs: maxSpeedMs!, avgSpeedMs: avgSpeedMs!, route,
  }
  const over = num(r.overspeedMs, 0, MS_CAP)
  if (over !== null) trip.overspeedMs = over
  return { trip, dropped: rawRoute.length - route.length }
}

/** Reads and checks a backup file. Anything damaged is dropped and counted, never trusted. */
export function parseBackup(text: string, themeIds: readonly string[]): ParseResult {
  if (text.length > BACKUP_LIMITS.MAX_TEXT_CHARS) return { ok: false, reason: 'too-big' }
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'not-json' }
  }
  const d = (data ?? {}) as Record<string, unknown>
  if (d.format !== BACKUP_FORMAT || !Array.isArray(d.trips)) return { ok: false, reason: 'not-backup' }
  if (typeof d.version !== 'number' || d.version > BACKUP_VERSION) return { ok: false, reason: 'too-new' }
  if (d.trips.length > BACKUP_LIMITS.MAX_TRIPS) return { ok: false, reason: 'too-big' }

  const trips: BackupTrip[] = []
  let skipped = 0
  let dropped = 0
  for (const raw of d.trips) {
    const c = cleanTrip(raw)
    if (!c) skipped++
    else {
      trips.push(c.trip)
      dropped += c.dropped
    }
  }
  return {
    ok: true,
    backup: {
      app: typeof d.app === 'string' ? d.app.slice(0, 40) : '',
      exportedAt: typeof d.exportedAt === 'string' ? d.exportedAt.slice(0, 40) : '',
      settings: d.settings == null ? null : normalizeSettings(d.settings, themeIds),
      trips,
      skippedTrips: skipped,
      droppedPoints: dropped,
    },
  }
}

/** Two trips with the same start, end and distance are treated as the same trip. */
export const tripKey = (t: Pick<Trip, 'startedAt' | 'endedAt' | 'distanceM'>): string => `${t.startedAt}|${t.endedAt}|${Math.round(t.distanceM)}`

export function planMerge(existingKeys: ReadonlySet<string>, incoming: readonly BackupTrip[]): { toAdd: BackupTrip[]; duplicates: number } {
  const seen = new Set(existingKeys)
  const toAdd: BackupTrip[] = []
  let duplicates = 0
  for (const t of incoming) {
    const k = tripKey(t)
    if (seen.has(k)) duplicates++
    else {
      seen.add(k)
      toAdd.push(t)
    }
  }
  return { toAdd, duplicates }
}
