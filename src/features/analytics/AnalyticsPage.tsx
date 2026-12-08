import { useMemo, useState } from 'react'
import { PageShell, Card, EmptyState, Segmented } from '../../ui/PageShell'
import { BarChart, LineChart } from '../../ui/charts'
import { useSettings } from '../../store/settings'
import { useSavedTrips } from '../../store/trips'
import { bucketize, records, tripDurationMs, periodStart, shiftPeriod, type Period, type TripSummary } from '../../core/analytics/stats'
import { formatDuration } from '../../core/gps/format'
import { metresToDistance, distanceUnitLabel, msToSpeed, speedUnitLabel } from '../../core/units/units'
import { tripsToCsv } from '../../core/export/csv'
import { exportFile } from '../../core/export/save'
import { buildReportPdf } from '../../core/export/pdf'
import { fmtDate } from '../../core/export/fmt'

const COUNT: Record<Period, number> = { day: 14, week: 12, month: 12 }
const RANGE_TEXT: Record<Period, string> = { day: 'last 14 days', week: 'last 12 weeks', month: 'last 12 months' }

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  )
}

export default function AnalyticsPage() {
  const { settings } = useSettings()
  const { trips, error } = useSavedTrips()
  const [period, setPeriod] = useState<Period>('week')
  const [aId, setAId] = useState<number | null>(null)
  const [bId, setBId] = useState<number | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const du = settings.distanceUnit
  const su = settings.speedUnit
  const dl = distanceUnitLabel(du)
  const sl = speedUnitLabel(su)
  const dist = (m: number) => metresToDistance(m, du)
  const spd = (ms: number | null) => (ms == null ? null : msToSpeed(ms, su))
  const fmtSpd = (ms: number | null) => (ms == null || ms <= 0 ? '--' : `${Math.round(msToSpeed(ms, su))} ${sl}`)

  const list = trips ?? []
  const now = Date.now()
  const buckets = useMemo(() => bucketize(list, period, COUNT[period], now), [list, period, now])
  const recs = useMemo(() => records(list), [list])
  const current = buckets[buckets.length - 1]

  const periodTrips = useMemo(() => {
    const from = shiftPeriod(periodStart(now, period), period, -(COUNT[period] - 1))
    return list.filter((t) => t.startedAt >= from)
  }, [list, period, now])

  const a = list.find((t) => t.id === aId) ?? null
  const b = list.find((t) => t.id === bId) ?? null

  const run = async (fn: () => Promise<'shared' | 'downloaded'>) => {
    setBusy(true)
    setMsg(null)
    try {
      setMsg((await fn()) === 'shared' ? 'Share sheet khul gayi, wahan se save ya send karein.' : 'File download ho gayi.')
    } catch (e) {
      console.error('Export failed', e)
      setMsg('Export nahi ho paya. Dobara try karein.')
    } finally {
      setBusy(false)
    }
  }

  const exportCsv = () => run(() => exportFile(`speedx-trips-${fmtDate(Date.now())}.csv`, 'text/csv', tripsToCsv(list)))
  const exportPdf = () => run(async () => {
    const pdf = await buildReportPdf(periodTrips, {
      title: 'SpeedX Pro driving report',
      rangeLabel: `All vehicles, ${RANGE_TEXT[period]}`,
      distanceUnit: du,
      speedUnit: su,
    })
    return exportFile(`speedx-report-${fmtDate(Date.now())}.pdf`, 'application/pdf', pdf)
  })

  if (error) return <PageShell title="Analytics"><p className="help error">{error}</p></PageShell>
  if (trips === null) return <PageShell title="Analytics"><p className="help">Load ho raha hai…</p></PageShell>
  if (trips.length === 0) {
    return (
      <PageShell title="Analytics" subtitle="Daily, weekly, monthly stats">
        <EmptyState title="Abhi data nahi" text="Pehli trip record aur save karein, phir yahan charts, records aur reports dikhenge." />
      </PageShell>
    )
  }

  const tripLabel = (t: TripSummary) => `${fmtDate(t.startedAt)} · ${metresToDistance(t.distanceM, du).toFixed(1)} ${dl}`
  const rows: { label: string; a: string; b: string; better: 'a' | 'b' | null }[] = a && b ? [
    { label: 'Distance', a: `${dist(a.distanceM).toFixed(2)} ${dl}`, b: `${dist(b.distanceM).toFixed(2)} ${dl}`, better: a.distanceM === b.distanceM ? null : a.distanceM > b.distanceM ? 'a' : 'b' },
    { label: 'Time', a: formatDuration(tripDurationMs(a)), b: formatDuration(tripDurationMs(b)), better: null },
    { label: 'Average', a: fmtSpd(a.avgSpeedMs), b: fmtSpd(b.avgSpeedMs), better: a.avgSpeedMs === b.avgSpeedMs ? null : a.avgSpeedMs > b.avgSpeedMs ? 'a' : 'b' },
    { label: 'Max', a: fmtSpd(a.maxSpeedMs), b: fmtSpd(b.maxSpeedMs), better: a.maxSpeedMs === b.maxSpeedMs ? null : a.maxSpeedMs > b.maxSpeedMs ? 'a' : 'b' },
  ] : []

  const recRow = (label: string, t: TripSummary | null, text: string) => (
    <div className="rec-row" key={label}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{t ? text : '--'}</div>
      {t && <div className="stat-label">{fmtDate(t.startedAt)}</div>}
    </div>
  )

  return (
    <PageShell title="Analytics" subtitle="Daily, weekly, monthly stats">
      <Segmented<Period> label="Period" value={period} onChange={setPeriod}
        options={[{ value: 'day', label: 'Day' }, { value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }]} />

      <Card title={period === 'day' ? 'Aaj' : period === 'week' ? 'Is hafte' : 'Is mahine'}>
        <div className="stats">
          <Stat label="Trips" value={String(current.trips)} />
          <Stat label="Distance" value={`${dist(current.distanceM).toFixed(2)} ${dl}`} />
          <Stat label="Moving" value={formatDuration(current.movingMs)} />
          <Stat label="Max" value={fmtSpd(current.maxSpeedMs)} />
          <Stat label="Average" value={fmtSpd(current.avgSpeedMs)} />
        </div>
      </Card>

      <Card title={`Distance (${dl})`}>
        <BarChart values={buckets.map((x) => dist(x.distanceM))} labels={buckets.map((x) => x.label)} unit={dl} emptyText="Is range mein koi distance nahi." />
      </Card>

      <Card title={`Average speed trend (${sl})`}>
        <LineChart values={buckets.map((x) => spd(x.avgSpeedMs))} labels={buckets.map((x) => x.label)} unit={sl} emptyText="Is range mein speed data nahi." />
      </Card>

      <Card title="Personal records">
        <div className="stats">
          {recRow('Max speed', recs.maxSpeed, fmtSpd(recs.maxSpeed?.maxSpeedMs ?? null))}
          {recRow('Longest distance', recs.longestDistance, `${dist(recs.longestDistance?.distanceM ?? 0).toFixed(1)} ${dl}`)}
          {recRow('Longest time', recs.longestTime, formatDuration(recs.longestTime ? tripDurationMs(recs.longestTime) : 0))}
          {recRow('Best average', recs.bestAvgSpeed, fmtSpd(recs.bestAvgSpeed?.avgSpeedMs ?? null))}
        </div>
        <p className="help" style={{ margin: '10px 0 0' }}>Best average ke liye trip mein kam se kam 1 minute chalna zaroori hai.</p>
      </Card>

      <Card title="Trip comparison">
        {list.length < 2 ? (
          <p className="help">Compare karne ke liye kam se kam 2 saved trips chahiye.</p>
        ) : (
          <>
            <div className="cmp-pick">
              <select aria-label="Trip A" value={aId ?? ''} onChange={(e) => setAId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Trip A chunein</option>
                {list.map((t) => <option key={t.id} value={t.id}>{tripLabel(t)}</option>)}
              </select>
              <select aria-label="Trip B" value={bId ?? ''} onChange={(e) => setBId(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Trip B chunein</option>
                {list.map((t) => <option key={t.id} value={t.id}>{tripLabel(t)}</option>)}
              </select>
            </div>
            {rows.length > 0 && (
              <table className="cmp">
                <thead><tr><th></th><th>A</th><th>B</th></tr></thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.label}>
                      <td>{r.label}</td>
                      <td className={r.better === 'a' ? 'win' : ''}>{r.a}</td>
                      <td className={r.better === 'b' ? 'win' : ''}>{r.b}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </>
        )}
      </Card>

      <Card title="Export">
        <p className="help">Reports phone par hi banti hain. Share sheet mein aap khud chunte hain ki file kahan jaye.</p>
        {msg && <p className="help">{msg}</p>}
        <div className="btn-row">
          <button className="btn" disabled={busy} onClick={() => void exportCsv()}>Export CSV (sab trips)</button>
          <button className="btn" disabled={busy} onClick={() => void exportPdf()}>PDF report ({RANGE_TEXT[period]})</button>
        </div>
      </Card>
    </PageShell>
  )
}
