import { haversineM } from './processor.ts'

export interface LatLng {
  lat: number
  lng: number
}

const MIN_STEP_M = 8
const MAX_POINTS = 2000

/** The path travelled since GPS started (or since cleared). Stationary jitter is ignored. */
export class LiveRoute {
  private pts: LatLng[] = []
  private len = 0

  add(lat: number, lng: number): void {
    const last = this.pts[this.pts.length - 1]
    if (last) {
      const d = haversineM(last.lat, last.lng, lat, lng)
      if (d < MIN_STEP_M) return
      this.len += d
    }
    this.pts.push({ lat, lng })
    if (this.pts.length > MAX_POINTS) {
      // keep the shape but halve the detail; always keep the newest point
      this.pts = this.pts.filter((_, i) => i % 2 === 0 || i === this.pts.length - 1)
    }
  }

  clear(): void {
    this.pts = []
    this.len = 0
  }

  points(): LatLng[] {
    return this.pts
  }

  lengthM(): number {
    return this.len
  }
}
