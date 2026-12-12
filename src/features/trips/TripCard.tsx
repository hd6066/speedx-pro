import { useState } from 'react'
import { Card } from '../../ui/PageShell'
import { useSettings, PROFILE_LABEL } from '../../store/settings'
import { useTripView, tripManager } from '../../store/trip'
import { formatDuration } from '../../core/gps/format'
import { metresToDistance, distanceUnitLabel, msToSpeed, speedUnitLabel } from '../../core/units/units'

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  )
}

export function TripCard() {
  const { snap, recovered, saving, error } = useTripView()
  const { settings } = useSettings()
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  const du = settings.distanceUnit
  const su = settings.speedUnit
  const fmtSpeed = (ms: number | null) => (ms == null || ms <= 0 ? '--' : `${Math.round(msToSpeed(ms, su))} ${speedUnitLabel(su)}`)

  if (snap.state === 'idle') {
    return (
      <Card title="Trip">
        <p className="help">
          Trip record nahi ho rahi. Start dabate hi GPS se route, distance aur speed record hone lagenge.
          {!settings.autoPause && ' Auto-pause Settings mein On kar sakte hain.'}
        </p>
        <div className="btn-row">
          <button className="btn primary" onClick={() => tripManager.start(settings.profile)}>
            Start Trip ({PROFILE_LABEL[settings.profile]})
          </button>
        </div>
      </Card>
    )
  }

  const stats = (
    <div className="stats">
      <Stat label="Time" value={formatDuration(snap.movingMs + snap.stoppedMs)} />
      <Stat label="Distance" value={`${metresToDistance(snap.distanceM, du).toFixed(2)} ${distanceUnitLabel(du)}`} />
      <Stat label="Average" value={fmtSpeed(snap.avgSpeedMs)} />
      <Stat label="Max" value={fmtSpeed(snap.maxSpeedMs)} />
      <Stat label="Moving" value={formatDuration(snap.movingMs)} />
      <Stat label="Stopped" value={formatDuration(snap.stoppedMs)} />
      {snap.overspeedMs > 0 && <Stat label="Over-speed" value={formatDuration(snap.overspeedMs)} />}
    </div>
  )

  if (snap.state === 'finished') {
    const tooShort = snap.distanceM < 100
    return (
      <Card title="Trip complete">
        {recovered && <p className="help">Ye trip pichli baar se bachi hui mili. Save ya Discard kar sakte hain.</p>}
        {stats}
        {tooShort && <p className="help" style={{ marginTop: 12 }}>Ye trip bahut chhoti hai (100 m se kam). Chahein to phir bhi save kar sakte hain.</p>}
        {error && <p className="help error" style={{ marginTop: 12 }}>{error}</p>}
        <div className="btn-row" style={{ marginTop: 12 }}>
          <button className="btn primary" disabled={saving} onClick={() => void tripManager.save()}>
            {saving ? 'Saving…' : 'Save trip'}
          </button>
          {confirmDiscard ? (
            <>
              <button className="btn danger" onClick={() => { setConfirmDiscard(false); tripManager.discard() }}>Haan, discard</button>
              <button className="btn" onClick={() => setConfirmDiscard(false)}>Wapas</button>
            </>
          ) : (
            <button className="btn" disabled={saving} onClick={() => setConfirmDiscard(true)}>Discard</button>
          )}
        </div>
      </Card>
    )
  }

  const paused = snap.state === 'paused'
  const auto = snap.pauseReason === 'auto'
  return (
    <Card title={paused ? (auto ? 'Trip auto-paused' : 'Trip paused') : 'Trip recording'}>
      {recovered && (
        <p className="help">Pichli trip adhuri mili (app band ho gayi thi). Resume karein, ya Stop dabakar save/discard karein.</p>
      )}
      {auto && <p className="help">Gaadi ruki hai, isliye trip khud pause hui. Chalte hi apne aap resume hogi.</p>}
      {stats}
      <div className="btn-row" style={{ marginTop: 12 }}>
        {paused ? (
          <button className="btn primary" onClick={() => tripManager.resume()}>Resume</button>
        ) : (
          <button className="btn" onClick={() => tripManager.pause()}>Pause</button>
        )}
        <button className="btn danger" onClick={() => tripManager.stop()}>Stop</button>
      </div>
    </Card>
  )
}
