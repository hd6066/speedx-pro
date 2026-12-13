const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

export function headingToCardinal(deg: number): string {
  const norm = ((deg % 360) + 360) % 360
  return DIRS[Math.round(norm / 45) % 8]
}

export function formatDuration(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

/** "26.123456° N" */
export function formatLat(lat: number): string {
  return `${Math.abs(lat).toFixed(6)}° ${lat >= 0 ? 'N' : 'S'}`
}

/** "77.123456° E" */
export function formatLng(lng: number): string {
  return `${Math.abs(lng).toFixed(6)}° ${lng >= 0 ? 'E' : 'W'}`
}

/** Plain "26.123456, 77.123456" (works pasted into any maps app). */
export function coordText(lat: number, lng: number): string {
  return `${lat.toFixed(6)}, ${lng.toFixed(6)}`
}

export const GPS_STATUS_TEXT: Record<string, string> = {
  idle: 'GPS off',
  'requesting-permission': 'Permission maang rahe hain',
  'permission-denied': 'Location permission denied',
  'services-disabled': 'Location services band hain',
  searching: 'GPS signal dhoondh rahe hain',
  active: 'GPS active',
  'signal-lost': 'GPS signal lost',
  'low-accuracy': 'GPS accuracy kam hai',
}
