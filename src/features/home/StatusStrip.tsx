import { useSettings } from '../../store/settings'
import { useLiveState } from '../../store/live'
import { openHud } from '../../store/ui'
import { GPS_STATUS_TEXT, headingToCardinal } from '../../core/gps/format'
import { signalLevel } from '../../core/gps/fixstats'

/** GPS signal, vehicle switch and the HUD button, in one line above the dial. */
export function StatusStrip() {
  const { settings, update } = useSettings()
  const live = useLiveState()
  const level = signalLevel(live.status === 'active', live.accuracyM)
  const detail = [
    live.accuracyM != null && live.status !== 'idle' ? `±${Math.round(live.accuracyM)} m` : null,
    live.headingDeg != null && live.status === 'active' ? `${headingToCardinal(live.headingDeg)} ${Math.round(live.headingDeg)}°` : null,
  ].filter(Boolean).join('  ·  ')

  return (
    <div className="strip">
      <div className="strip-left">
        <div className="bars" aria-label={`GPS signal ${level} of 4`} role="img">
          {[1, 2, 3, 4].map((i) => <i key={i} className={i <= level ? 'on' : ''} />)}
        </div>
        <div className="strip-text">
          <div className="strip-l1">{GPS_STATUS_TEXT[live.status]}</div>
          {detail && <div className="strip-l2">{detail}</div>}
        </div>
      </div>
      <div className="strip-right">
        <div className="pill" role="radiogroup" aria-label="Vehicle">
          {(['car', 'bike'] as const).map((p) => (
            <button key={p} role="radio" aria-checked={settings.profile === p} className={settings.profile === p ? 'on' : ''}
              onClick={() => update({ profile: p })}>{p === 'car' ? 'Car' : 'Bike'}</button>
          ))}
        </div>
        <button className="hud-btn" onClick={openHud} aria-label="HUD mode kholein">HUD</button>
      </div>
    </div>
  )
}
