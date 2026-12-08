import { useEffect, useState } from 'react'
import { liveQuery } from 'dexie'
import { db } from '../db/schema'
import type { TripSummary } from '../core/analytics/stats'

/** Saved trips without their (large) route, newest first. Updates by itself when trips change. */
export function useSavedTrips(): { trips: TripSummary[] | null; error: string | null } {
  const [trips, setTrips] = useState<TripSummary[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => {
    const sub = liveQuery(() =>
      db.trips.orderBy('startedAt').reverse().toArray()
        .then((rows) => rows.map(({ route: _route, ...rest }) => rest as TripSummary)),
    ).subscribe({
      next: setTrips,
      error: (e) => { console.error('Trips load failed', e); setError('Saved trips load nahi ho payi.') },
    })
    return () => sub.unsubscribe()
  }, [])
  return { trips, error }
}
