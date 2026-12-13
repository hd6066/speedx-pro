import { useEffect, useState } from 'react'
import { Card } from '../../ui/PageShell'
import { Stat } from './Stat'
import { useLiveState } from '../../store/live'
import { useToolsView, toolsStore } from '../../store/tools'
import { GPS_STATUS_TEXT } from '../../core/gps/format'
import { accuracyLabel } from '../../core/gps/fixstats'

const SOURCE: Record<string, string> = { gps: 'GPS speed', estimated: 'Estimated speed', none: '--' }

export function DiagnosticsCard() {
  const live = useLiveState()
  const { fixes } = useToolsView()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const age = fixes.lastFixAt == null ? null : Math.max(0, Math.round((now - fixes.lastFixAt) / 1000))
  const rate = fixes.avgIntervalMs ? `${(fixes.avgIntervalMs / 1000).toFixed(1)} s` : '--'
  const poorPct = fixes.total > 0 ? `${Math.round((fixes.poor / fixes.total) * 100)}%` : '--'

  return (
    <Card title="GPS diagnostics">
      <div className="stats">
        <Stat label="Status" value={GPS_STATUS_TEXT[live.status] ?? live.status} />
        <Stat label="Accuracy abhi" value={live.accuracyM == null ? '--' : `±${Math.round(live.accuracyM)} m`} hint={accuracyLabel(live.accuracyM)} />
        <Stat label="Accuracy (avg)" value={fixes.avgAccuracyM == null ? '--' : `±${Math.round(fixes.avgAccuracyM)} m`} hint={accuracyLabel(fixes.avgAccuracyM)} />
        <Stat label="Update gap" value={rate} />
        <Stat label="Aakhri fix" value={age == null ? '--' : `${age} s pehle`} />
        <Stat label="Total fixes" value={String(fixes.total)} />
        <Stat label="Kharab accuracy" value={poorPct} hint="50 m se zyada" />
        <Stat label="Speed source" value={SOURCE[live.source] ?? '--'} />
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 10 }}>
        Satellites ki ginti Android ke location API se is app ko nahi milti, isliye wo yahan nahi dikhayi gayi.
        "Kharab accuracy" wali fixes se speed aur distance ginti nahi hoti.
      </p>
      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn" onClick={() => toolsStore.resetDiagnostics()}>Reset counters</button>
      </div>
    </Card>
  )
}
