import { PageShell } from '../../ui/PageShell'
import { CompassCard } from './CompassCard'
import { LocationCard } from './LocationCard'
import { AltitudeCard } from './AltitudeCard'
import { RouteCard } from './RouteCard'
import { DiagnosticsCard } from './DiagnosticsCard'

export default function ToolsPage() {
  return (
    <PageShell title="Tools" subtitle="Compass, location, GPS">
      <CompassCard />
      <LocationCard />
      <AltitudeCard />
      <RouteCard />
      <DiagnosticsCard />
    </PageShell>
  )
}
