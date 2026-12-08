import type { RoutePoint } from '../trip/types'

export interface Series {
  values: number[]   // speed in m/s
  seconds: number[]  // seconds since the first point
}

/** Reduces a route to at most maxPoints speed samples (chunk averages) for the speed graph. */
export function speedSeries(route: readonly RoutePoint[], maxPoints = 60): Series {
  if (route.length === 0) return { values: [], seconds: [] }
  const t0 = route[0].t
  const chunk = Math.max(1, Math.ceil(route.length / maxPoints))
  const values: number[] = []
  const seconds: number[] = []
  for (let i = 0; i < route.length; i += chunk) {
    const part = route.slice(i, i + chunk)
    values.push(part.reduce((s, p) => s + p.speedMs, 0) / part.length)
    seconds.push(Math.round((part[0].t - t0) / 1000))
  }
  return { values, seconds }
}
