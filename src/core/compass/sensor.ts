import { compassHeading, smoothAngle } from './heading'

export type CompassStatus = 'starting' | 'ok' | 'unavailable'

const SMOOTHING = 0.2
const MIN_INTERVAL_MS = 66      // about 15 updates per second is plenty
const NO_DATA_AFTER_MS = 2500

/**
 * Listens to the phone's north-referenced orientation sensor. Reports the MAGNETIC heading.
 * Call the returned function to stop (do this when the compass is not on screen to save battery).
 */
export function startCompass(onHeading: (deg: number) => void, onStatus: (s: CompassStatus) => void): () => void {
  let smooth: number | null = null
  let lastEmit = 0
  let got = false
  onStatus('starting')

  const handle = (e: DeviceOrientationEvent) => {
    if (e.alpha == null || e.beta == null || e.gamma == null) return
    const raw = compassHeading(e.alpha, e.beta, e.gamma)
    if (raw == null) return
    smooth = smooth == null ? raw : smoothAngle(smooth, raw, SMOOTHING)
    if (!got) {
      got = true
      onStatus('ok')
    }
    const now = performance.now()
    if (now - lastEmit >= MIN_INTERVAL_MS) {
      lastEmit = now
      onHeading(smooth)
    }
  }
  // Some browsers send north-referenced data on the plain event (absolute = true); relative data is ignored.
  const handlePlain = (e: DeviceOrientationEvent) => { if (e.absolute) handle(e) }

  window.addEventListener('deviceorientationabsolute', handle as EventListener)
  window.addEventListener('deviceorientation', handlePlain as EventListener)
  const timer = setTimeout(() => { if (!got) onStatus('unavailable') }, NO_DATA_AFTER_MS)

  return () => {
    clearTimeout(timer)
    window.removeEventListener('deviceorientationabsolute', handle as EventListener)
    window.removeEventListener('deviceorientation', handlePlain as EventListener)
  }
}
