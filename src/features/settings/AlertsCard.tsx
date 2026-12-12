import { useState } from 'react'
import { Card, Segmented, Stepper, Toggle } from '../../ui/PageShell'
import { useSettings, PROFILE_LABEL, type LimitMode, type Sensitivity } from '../../store/settings'
import { SENSITIVITY_MARGIN, type AlertSettings } from '../../store/settingsModel'
import { alertController } from '../../store/alerts'
import { voiceSupported } from '../../core/alerts/notify'
import { kmhToSpeed, speedToKmh, speedUnitLabel, type SpeedUnit } from '../../core/units/units'

const PRESETS: Record<SpeedUnit, number[]> = {
  kmh: [30, 50, 60, 80, 100, 120],
  mph: [20, 30, 40, 50, 60, 70],
  knots: [15, 25, 35, 45, 55],
}

export function AlertsCard() {
  const { settings, update } = useSettings()
  const [msg, setMsg] = useState<string | null>(null)
  const a = settings.alerts
  const unit = settings.speedUnit
  const ul = speedUnitLabel(unit)
  const limitKmh = settings.limitsKmh[settings.limitMode]
  const shown = Math.round(kmhToSpeed(limitKmh, unit))
  const alertAt = Math.round(kmhToSpeed(limitKmh * (1 + SENSITIVITY_MARGIN[a.sensitivity]), unit))

  const patchAlerts = (p: Partial<AlertSettings>) => update({ alerts: { ...a, ...p } })
  const setLimit = (display: number) => {
    const kmh = Math.min(300, Math.max(10, speedToKmh(display, unit)))
    update({ limitsKmh: { ...settings.limitsKmh, [settings.limitMode]: Math.round(kmh * 100) / 100 } })
  }
  const test = () => {
    setMsg(alertController.test() ? 'Test alert chalaya. Awaaz/vibration na aaye to phone ki volume aur silent mode check karein.' : 'Koi alert type On nahi hai (Beep, Voice ya Vibration On karein).')
  }

  return (
    <Card title={`Speed alerts (${PROFILE_LABEL[settings.profile]})`}>
      <Toggle label="Speed alerts" checked={a.enabled} onChange={(v) => patchAlerts({ enabled: v })}
        help="Limit se upar jaane par beep, voice ya vibration." />

      <Segmented<LimitMode> label="Limit type" value={settings.limitMode} onChange={(v) => update({ limitMode: v })}
        options={[{ value: 'city', label: 'City' }, { value: 'highway', label: 'Highway' }, { value: 'custom', label: 'Custom' }]} />
      <Stepper label="Speed limit" value={shown} unit={ul} onMinus={() => setLimit(shown - 5)} onPlus={() => setLimit(shown + 5)} />
      <div className="chips" aria-label="Preset limits">
        {PRESETS[unit].map((p) => (
          <button key={p} className={p === shown ? 'chip active' : 'chip'} onClick={() => setLimit(p)}>{p}</button>
        ))}
      </div>

      <Segmented<Sensitivity> label="Sensitivity" value={a.sensitivity} onChange={(v) => patchAlerts({ sensitivity: v })}
        options={[{ value: 'high', label: 'Exact' }, { value: 'medium', label: '+5%' }, { value: 'low', label: '+10%' }]} />
      <p className="help" style={{ margin: '0 0 6px' }}>Alert {alertAt} {ul} se upar bajega.</p>

      <Segmented<'5' | '10' | '30' | '60'> label="Repeat every" value={String(a.repeatSec) as '5' | '10' | '30' | '60'}
        onChange={(v) => patchAlerts({ repeatSec: Number(v) as AlertSettings['repeatSec'] })}
        options={[{ value: '5', label: '5s' }, { value: '10', label: '10s' }, { value: '30', label: '30s' }, { value: '60', label: '60s' }]} />

      <Toggle label="Beep" checked={a.audio} onChange={(v) => patchAlerts({ audio: v })} />
      <Toggle label="Voice" checked={a.voice} onChange={(v) => patchAlerts({ voice: v })}
        help={voiceSupported() ? 'Bol kar batata hai.' : 'Is device/browser par voice support nahi mili.'} />
      <Toggle label="Vibration" checked={a.vibration} onChange={(v) => patchAlerts({ vibration: v })} />

      {msg && <p className="help" style={{ marginTop: 8 }}>{msg}</p>}
      <div className="btn-row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={test}>Test alert</button>
      </div>
    </Card>
  )
}
