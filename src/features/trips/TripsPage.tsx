import { useState } from 'react'
import { PageShell, Card, EmptyState } from '../../ui/PageShell'
import { TripCard } from './TripCard'
import { TripDetail } from './TripDetail'
import { db } from '../../db/schema'
import { useSettings, PROFILE_LABEL } from '../../store/settings'
import { useSavedTrips } from '../../store/trips'
import { formatDuration } from '../../core/gps/format'
import { metresToDistance, distanceUnitLabel, msToSpeed, speedUnitLabel } from '../../core/units/units'
import type { TripSummary } from '../../core/analytics/stats'

function TripRow({ trip, onOpen }: { trip: TripSummary; onOpen: () => void }) {
  const { settings } = useSettings()
  const [confirm, setConfirm] = useState(false)
  const du = settings.distanceUnit
  const su = settings.speedUnit
  const when = new Date(trip.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <div className="trip-item">
      <button className="trip-main trip-open" onClick={onOpen} aria-label={`Trip detail ${when}`}>
        <div className="trip-title">{when} · {PROFILE_LABEL[trip.profile]}</div>
        <div className="trip-meta">
          {metresToDistance(trip.distanceM, du).toFixed(2)} {distanceUnitLabel(du)} · {formatDuration(trip.movingMs + trip.stoppedMs)} ·
          avg {Math.round(msToSpeed(trip.avgSpeedMs, su))} · max {Math.round(msToSpeed(trip.maxSpeedMs, su))} {speedUnitLabel(su)}
        </div>
      </button>
      {confirm ? (
        <div className="trip-actions">
          <button className="btn small danger"
            onClick={() => trip.id != null && void db.trips.delete(trip.id).catch((e) => console.error('Delete failed', e))}>
            Delete
          </button>
          <button className="btn small" onClick={() => setConfirm(false)}>Nahi</button>
        </div>
      ) : (
        <button className="btn small" onClick={() => setConfirm(true)}>Delete</button>
      )}
    </div>
  )
}

export default function TripsPage() {
  const { trips, error } = useSavedTrips()
  const [openId, setOpenId] = useState<number | null>(null)

  if (openId != null) return <TripDetail id={openId} onBack={() => setOpenId(null)} />

  return (
    <PageShell title="Trips" subtitle="Record aur saved trips">
      <TripCard />
      <Card title="Saved trips">
        {error ? (
          <p className="help error">{error}</p>
        ) : trips === null ? (
          <p className="help">Load ho rahi hain…</p>
        ) : trips.length === 0 ? (
          <EmptyState title="Koi saved trip nahi" text="Trip Start karke Stop karein aur Save dabayein, wo yahan dikhegi." />
        ) : (
          <>
            <p className="help">Detail, route aur speed graph ke liye trip par tap karein.</p>
            {trips.map((t) => <TripRow key={t.id} trip={t} onOpen={() => t.id != null && setOpenId(t.id)} />)}
          </>
        )}
      </Card>
    </PageShell>
  )
}
