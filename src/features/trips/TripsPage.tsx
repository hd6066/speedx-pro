import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { PageShell, Card, EmptyState } from '../../ui/PageShell'
import { TripCard } from './TripCard'
import { db } from '../../db/schema'
import { useSettings, PROFILE_LABEL } from '../../store/settings'
import { formatDuration } from '../../core/gps/format'
import { metresToDistance, distanceUnitLabel, msToSpeed, speedUnitLabel } from '../../core/units/units'
import type { Trip } from '../../core/trip/types'

type TripRowData = Omit<Trip, 'route'> & { points: number }

/** Saved trips without their (large) route, newest first. Updates by itself when trips change. */
function useSavedTrips(): { trips: TripRowData[] | null; error: string | null } {
  const [trips, setTrips] = useState<TripRowData[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const sub = liveQuery(() =>
      db.trips.orderBy('startedAt').reverse().toArray()
        .then((rows) => rows.map(({ route, ...rest }) => ({ ...rest, points: route.length }))),
    ).subscribe({
      next: setTrips,
      error: (e) => { console.error('Trips load failed', e); setError('Saved trips load nahi ho payi.') },
    })
    return () => sub.unsubscribe()
  }, [])
  return { trips, error }
}

function TripRow({ trip }: { trip: TripRowData }) {
  const { settings } = useSettings()
  const [confirm, setConfirm] = useState(false)
  const du = settings.distanceUnit
  const su = settings.speedUnit
  const when = new Date(trip.startedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
  return (
    <div className="trip-item">
      <div className="trip-main">
        <div className="trip-title">{when} · {PROFILE_LABEL[trip.profile]}</div>
        <div className="trip-meta">
          {metresToDistance(trip.distanceM, du).toFixed(2)} {distanceUnitLabel(du)} · {formatDuration(trip.movingMs + trip.stoppedMs)} ·
          avg {Math.round(msToSpeed(trip.avgSpeedMs, su))} · max {Math.round(msToSpeed(trip.maxSpeedMs, su))} {speedUnitLabel(su)}
        </div>
      </div>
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
          trips.map((t) => <TripRow key={t.id} trip={t} />)
        )}
      </Card>
    </PageShell>
  )
}
