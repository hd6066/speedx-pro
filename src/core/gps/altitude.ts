export interface AltitudeStats {
  current: number | null
  min: number | null
  max: number | null
  ascent: number   // total climbed, metres
  descent: number  // total descended, metres
}

const STEP_M = 3   // GPS altitude jitters by a few metres, so smaller changes are not counted as climbing

export class AltitudeTracker {
  private cur: number | null = null
  private min: number | null = null
  private max: number | null = null
  private ref: number | null = null
  private up = 0
  private down = 0

  feed(altitudeM: number): void {
    if (!Number.isFinite(altitudeM)) return
    this.cur = altitudeM
    this.min = this.min === null ? altitudeM : Math.min(this.min, altitudeM)
    this.max = this.max === null ? altitudeM : Math.max(this.max, altitudeM)
    if (this.ref === null) {
      this.ref = altitudeM
      return
    }
    const d = altitudeM - this.ref
    if (d >= STEP_M) {
      this.up += d
      this.ref = altitudeM
    } else if (d <= -STEP_M) {
      this.down += -d
      this.ref = altitudeM
    }
  }

  reset(): void {
    this.cur = this.min = this.max = this.ref = null
    this.up = this.down = 0
  }

  stats(): AltitudeStats {
    return { current: this.cur, min: this.min, max: this.max, ascent: this.up, descent: this.down }
  }
}
