import { Card } from '../../ui/PageShell'
import { Stat } from './Stat'
import { useSettings } from '../../store/settings'
import { useToolsView, toolsStore } from '../../store/tools'

const FT = 3.28084

export function AltitudeCard() {
  const { settings } = useSettings()
  const { altitude: a } = useToolsView()
  const feet = settings.distanceUnit === 'mi'
  const unit = feet ? 'ft' : 'm'
  const f = (m: number | null) => (m == null ? '--' : `${Math.round(feet ? m * FT : m)} ${unit}`)

  return (
    <Card title="Altitude">
      <div className="stats">
        <Stat label="Abhi" value={f(a.current)} />
        <Stat label="Sabse neeche" value={f(a.min)} />
        <Stat label="Sabse upar" value={f(a.max)} />
        <Stat label="Chadhai (total)" value={a.current == null ? '--' : f(a.ascent)} />
        <Stat label="Utrai (total)" value={a.current == null ? '--' : f(a.descent)} />
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 10 }}>
        GPS altitude kai baar 10 se 30 m tak galat hoti hai. 3 m se chhote badlav chadhai mein nahi ginte jaate.
      </p>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => toolsStore.resetAltitude()}>Reset altitude</button>
      </div>
    </Card>
  )
}
