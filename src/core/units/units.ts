export type SpeedUnit = 'kmh' | 'mph' | 'knots'
export type DistanceUnit = 'km' | 'mi' | 'nm'
export type TempUnit = 'c' | 'f'

const MS_TO_KMH = 3.6
const MS_TO_MPH = 2.2369362920544
const MS_TO_KNOTS = 1.9438444924406

/** GPS speed arrives in m/s; convert to the user's unit. */
export function msToSpeed(ms: number, unit: SpeedUnit): number {
  switch (unit) {
    case 'kmh': return ms * MS_TO_KMH
    case 'mph': return ms * MS_TO_MPH
    case 'knots': return ms * MS_TO_KNOTS
  }
}

export function speedUnitLabel(unit: SpeedUnit): string {
  return unit === 'kmh' ? 'km/h' : unit === 'mph' ? 'mph' : 'kn'
}

/** Distance is stored in metres. */
export function metresToDistance(m: number, unit: DistanceUnit): number {
  switch (unit) {
    case 'km': return m / 1000
    case 'mi': return m / 1609.344
    case 'nm': return m / 1852
  }
}

export function distanceUnitLabel(unit: DistanceUnit): string {
  return unit === 'km' ? 'km' : unit === 'mi' ? 'mi' : 'nm'
}

export function celsiusToTemp(c: number, unit: TempUnit): number {
  return unit === 'c' ? c : c * 1.8 + 32
}

/** Limits are stored in km/h; these convert to and from the unit shown on screen. */
export function kmhToSpeed(kmh: number, unit: SpeedUnit): number {
  return msToSpeed(kmh / 3.6, unit)
}

export function speedToKmh(value: number, unit: SpeedUnit): number {
  return (value / msToSpeed(1, unit)) * 3.6
}
