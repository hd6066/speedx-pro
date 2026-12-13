const RAD = Math.PI / 180

/**
 * Compass heading (0-360, clockwise from north) from the phone's orientation angles.
 * Works lying flat (uses the top of the phone) and held upright (uses the back camera direction).
 * `alpha` must come from an absolute (north-referenced) orientation sensor.
 */
export function compassHeading(alpha: number, beta: number, gamma: number): number | null {
  if (![alpha, beta, gamma].every(Number.isFinite)) return null
  const a = alpha * RAD, b = beta * RAD, g = gamma * RAD
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cg = Math.cos(g), sg = Math.sin(g)
  const screenUp = cb * cg // how much the screen faces the sky
  let east: number, north: number
  if (Math.abs(screenUp) > 0.7) {
    east = -sa * cb // top of the phone
    north = ca * cb
  } else {
    east = -(ca * sg + sa * sb * cg) // back of the phone
    north = -(sa * sg - ca * sb * cg)
  }
  if (east * east + north * north < 1e-6) return null
  const h = Math.atan2(east, north) / RAD
  return h < 0 ? h + 360 : h
}

/** Moves `prev` towards `next` by fraction k along the shortest way round the circle (359 -> 1 goes through 0). */
export function smoothAngle(prev: number, next: number, k: number): number {
  const d = ((next - prev + 540) % 360) - 180
  return (prev + d * k + 360) % 360
}
