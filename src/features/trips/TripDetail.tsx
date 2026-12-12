import { useEffect, useState } from 'react'
import { PageShell, Card } from '../../ui/PageShell'
import { LineChart, RouteMap } from '../../ui/charts'
import { db } from '../../db/schema'
import { useSettings, PROFILE_LABEL } from '../../store/settings'
import { formatDuration } from '../../core/gps/format'
import { metresToDistance, distanceUnitLabel, msToSpeed, speedUnitLabel } from '../../core/units/units'
import { speedSeries } from '../../core/analytics/series'
import { routeToCsv } from '../../core/export/csv'
import { exportFile } from '../../core/export/save'
import { fmtDateTime } from '../../core/export/fmt'
import type { Trip } from '../../core/trip/types'

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  )
}

export function TripDetail({ id, onBack }: { id: number; onBack: () => void }) {
  const { settings } = useSettings()
  const [trip, setTrip] = useState<Trip | null | undefined>(undefined) // undefined = loading, null = missing
  const [confirm, setConfirm] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    db.trips.get(id).then((t) => alive && setTrip(t ?? null)).catch((e) => { console.error(e); if (alive) setTrip(null) })
    return () => { alive = false }
  }, [id])

  const du = settings.distanceUnit
  const su = settings.speedUnit

  if (trip === undefined) return <PageShell title="Trip"><p className="help">Load ho rahi hai…</p></PageShell>
  if (trip === null) {
    return (
      <PageShell title="Trip">
        <Card><p className="help">Ye trip nahi mili (shayad delete ho chuki hai).</p>
          <button className="btn" onClick={onBack}>Wapas</button></Card>
      </PageShell>
    )
  }

  const series = speedSeries(trip.route)
  const spd = (ms: number) => `${Math.round(msToSpeed(ms, su))} ${speedUnitLabel(su)}`

  const exportRoute = async () => {
    try {
      const how = await exportFile(`speedx-trip-${trip.startedAt}.csv`, 'text/csv', routeToCsv(trip.route))
      setMsg(how === 'shared' ? 'Share sheet khul gayi.' : 'CSV download ho gayi.')
    } catch (e) {
      console.error(e)
      setMsg('Export nahi ho paya.')
    }
  }

  return (
    <PageShell title="Trip detail" subtitle={`${fmtDateTime(trip.startedAt)} · ${PROFILE_LABEL[trip.profile]}`}>
      <Card title="Summary">
        <div className="stats">
          <Stat label="Distance" value={`${metresToDistance(trip.distanceM, du).toFixed(2)} ${distanceUnitLabel(du)}`} />
          <Stat label="Time" value={formatDuration(trip.movingMs + trip.stoppedMs)} />
          <Stat label="Moving" value={formatDuration(trip.movingMs)} />
          <Stat label="Stopped" value={formatDuration(trip.stoppedMs)} />
          <Stat label="Paused" value={formatDuration(trip.pausedMs)} />
          {(trip.overspeedMs ?? 0) > 0 && <Stat label="Over-speed" value={formatDuration(trip.overspeedMs ?? 0)} />}
          <Stat label="Average" value={spd(trip.avgSpeedMs)} />
          <Stat label="Max" value={spd(trip.maxSpeedMs)} />
        </div>
      </Card>
      <Card title="Route">
        <RouteMap points={trip.route} />
        <p className="help" style={{ margin: '8px 0 0' }}>Hara = start, laal = end. Ye offline route line hai, map tiles nahi.</p>
      </Card>
      <Card title="Speed graph">
        <LineChart
          values={series.values.map((v) => msToSpeed(v, su))}
          labels={series.seconds.map((s) => formatDuration(s * 1000))}
          unit={speedUnitLabel(su)}
          emptyText="Speed data nahi hai."
        />
      </Card>
      <Card title="Actions">
        {msg && <p className="help">{msg}</p>}
        <div className="btn-row">
          <button className="btn" onClick={() => void exportRoute()}>Export route CSV</button>
          {confirm ? (
            <>
              <button className="btn danger" onClick={() => void db.trips.delete(id).then(onBack).catch((e) => { console.error(e); setMsg('Delete nahi ho payi.') })}>Haan, delete</button>
              <button className="btn" onClick={() => setConfirm(false)}>Nahi</button>
            </>
          ) : (
            <button className="btn danger" onClick={() => setConfirm(true)}>Delete trip</button>
          )}
        </div>
        <div className="btn-row" style={{ marginTop: 10 }}>
          <button className="btn" onClick={onBack}>Wapas</button>
        </div>
      </Card>
    </PageShell>
  )
}
