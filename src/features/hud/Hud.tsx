import { useEffect, useRef, useState } from 'react'
import { Capacitor, type PluginListenerHandle } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import { useSettings } from '../../store/settings'
import { useLiveState } from '../../store/live'
import { useAlertView } from '../../store/alerts'
import { closeHud } from '../../store/ui'
import { HUD_COLORS, HUD_DIMS, HUD_DIM_OPACITY, type HudColor, type HudDim } from '../../store/settingsModel'
import { kmhToSpeed, msToSpeed, speedUnitLabel } from '../../core/units/units'
import { GPS_STATUS_TEXT, headingToCardinal } from '../../core/gps/format'

const COLOR_CSS: Record<HudColor, string> = {
  theme: 'var(--accent)',
  white: '#ffffff',
  green: '#00ff66',
  amber: '#ffb000',
  red: '#ff3b30',
}
const COLOR_LABEL: Record<HudColor, string> = { theme: 'Theme', white: 'White', green: 'Green', amber: 'Amber', red: 'Red' }
const DIM_LABEL: Record<HudDim, string> = { high: 'Bright 100%', medium: 'Dim 70%', low: 'Dim 45%' }
const BAR_HIDE_MS = 4000

type Awake = 'on' | 'off' | 'unsupported'

/** Full-screen heads-up display: huge speed, black background, optional mirror for windshield reflection. */
export function Hud() {
  const { settings, update } = useSettings()
  const live = useLiveState()
  const alert = useAlertView()
  const [bar, setBar] = useState(true)
  const [awake, setAwake] = useState<Awake>('off')
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hud = settings.hud

  const showBar = () => {
    setBar(true)
    if (hideTimer.current) clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setBar(false), BAR_HIDE_MS)
  }

  useEffect(() => {
    showBar()
    return () => { if (hideTimer.current) clearTimeout(hideTimer.current) }
  }, [])

  // Keep the screen on while the HUD is open (if the device supports it).
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let alive = true
    const request = async () => {
      if (!('wakeLock' in navigator)) { setAwake('unsupported'); return }
      try {
        lock = await navigator.wakeLock.request('screen')
        if (!alive) { void lock.release(); return }
        setAwake('on')
        lock.addEventListener('release', () => alive && setAwake('off'))
      } catch (e) {
        console.error('Wake lock failed', e)
        setAwake('off')
      }
    }
    void request()
    const onVisible = () => { if (document.visibilityState === 'visible') void request() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release().catch(() => undefined)
    }
  }, [])

  // Android back button and the Escape key close the HUD.
  useEffect(() => {
    let dead = false
    let handle: PluginListenerHandle | undefined
    if (Capacitor.isNativePlatform()) {
      void CapApp.addListener('backButton', () => closeHud()).then((h) => { if (dead) void h.remove(); else handle = h })
    }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') closeHud() }
    window.addEventListener('keydown', onKey)
    return () => {
      dead = true
      window.removeEventListener('keydown', onKey)
      void handle?.remove()
    }
  }, [])

  const su = settings.speedUnit
  const speed = live.speedMs == null ? null : Math.round(msToSpeed(live.speedMs, su))
  const limit = alert.enabled ? Math.round(kmhToSpeed(settings.limitsKmh[settings.limitMode], su)) : null
  const cycle = <T,>(list: readonly T[], cur: T): T => list[(list.indexOf(cur) + 1) % list.length]

  return (
    <div className={alert.over ? 'hud over' : 'hud'} onClick={showBar} role="dialog" aria-label="HUD"
      style={{ ['--hud-color' as string]: COLOR_CSS[hud.color] }}>
      <div className="hud-stage" style={{ transform: hud.mirror ? 'scaleX(-1)' : undefined, opacity: HUD_DIM_OPACITY[hud.dim] }}>
        <div className="hud-number">{speed == null ? '--' : speed}</div>
        <div className="hud-unit">{speedUnitLabel(su)}</div>
        {live.status !== 'active' && <div className="hud-status">{GPS_STATUS_TEXT[live.status]}</div>}
        {hud.extras && (
          <div className="hud-extras">
            {limit != null && <span className={alert.over ? 'hud-limit over' : 'hud-limit'}>LIMIT {limit}</span>}
            {live.headingDeg != null && live.status === 'active' && <span>{headingToCardinal(live.headingDeg)}</span>}
          </div>
        )}
      </div>

      <button className="hud-x" onClick={(e) => { e.stopPropagation(); closeHud() }} aria-label="HUD band karein">✕</button>

      <div className={bar ? 'hud-bar' : 'hud-bar hidden'} onClick={(e) => { e.stopPropagation(); showBar() }}>
        <div className="hud-bar-row">
          <button className={hud.mirror ? 'on' : ''} aria-pressed={hud.mirror} onClick={() => update({ hud: { ...hud, mirror: !hud.mirror } })}>Mirror</button>
          <button onClick={() => update({ hud: { ...hud, color: cycle(HUD_COLORS, hud.color) } })}>Color: {COLOR_LABEL[hud.color]}</button>
          <button onClick={() => update({ hud: { ...hud, dim: cycle(HUD_DIMS, hud.dim) } })}>{DIM_LABEL[hud.dim]}</button>
        </div>
        <div className="hud-bar-note">
          {awake === 'on' ? 'Screen on rahegi' : awake === 'unsupported' ? 'Is device par screen-on ka support nahi' : 'Screen apne aap band ho sakti hai'}
          {'  ·  '}Screen par tap karein: controls
        </div>
      </div>
    </div>
  )
}
