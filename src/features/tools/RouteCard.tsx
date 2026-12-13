import { Card } from '../../ui/PageShell'
import { RouteMap } from '../../ui/charts'
import { Stat } from './Stat'
import { useSettings } from '../../store/settings'
import { useToolsView, toolsStore } from '../../store/tools'
import { metresToDistance, distanceUnitLabel } from '../../core/units/units'

export function RouteCard() {
  const { settings } = useSettings()
  const { route, routeLengthM } = useToolsView()
  const du = settings.distanceUnit
  return (
    <Card title="Live route">
      <RouteMap points={route} emptyText="Abhi koi route nahi. GPS chalu karke chalna shuru karein, line yahan banti jayegi." />
      <div className="stats" style={{ marginTop: 10 }}>
        <Stat label="Points" value={String(route.length)} />
        <Stat label="Distance" value={`${metresToDistance(routeLengthM, du).toFixed(2)} ${distanceUnitLabel(du)}`} />
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 8 }}>
        GPS chalu hone ke baad ka raasta. Hara = start, laal = abhi. Ye offline line hai, map tiles nahi. Saved trips ka route Trips tab mein milta hai.
      </p>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => toolsStore.clearRoute()}>Clear route</button>
      </div>
    </Card>
  )
}
