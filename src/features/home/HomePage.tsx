import { Gauge } from '../../ui/Gauge'
import { SpeedTrace } from '../../ui/SpeedTrace'
import { StatusStrip } from './StatusStrip'
import { TripCard } from '../trips/TripCard'
import { useSettings, GAUGE_RANGES } from '../../store/settings'
import { useLiveState, startGps, stopGps, resetSession } from '../../store/live'
import { useAlertView } from '../../store/alerts'
import { useSpeedHistory } from '../../store/history'
import { getTheme } from '../../ui/themes'
import { msToSpeed, speedUnitLabel, metresToDistance, distanceUnitLabel, kmhToSpeed } from '../../core/units/units'
import { formatDuration, headingToCardinal, GPS_STATUS_TEXT } from '../../core/gps/format'
import type { GpsStatus, SpeedSource } from '../../core/gps/types'

const SOURCE_TEXT: Record<SpeedSource, string> = {
  gps: 'GPS speed',
  estimated: 'Estimated speed',
  none: 'No speed data',
}

const STATUS_HELP: Partial<Record<GpsStatus, string>> = {
  idle: 'Speed dikhane ke liye SpeedX Pro ko aapki location chahiye. Location sirf aapke phone par rehti hai, kahin upload nahi hoti.',
  'permission-denied': 'Location permission band hai. Android Settings > Apps > SpeedX Pro > Permissions > Location mein jaakar allow karein, phir Start GPS dabayein.',
  'services-disabled': 'Phone ki Location (GPS) off hai. Quick settings se Location ON karein, phir Start GPS dabayein.',
  searching: 'GPS signal dhoondh rahe hain. Khuli jagah par rahein, pehle fix mein kuch seconds lag sakte hain.',
  'signal-lost': 'GPS signal chala gaya. Signal wapas aate hi speed dobara dikhegi.',
  'low-accuracy': 'GPS accuracy kam hai, isliye speed aur distance abhi count nahi ho rahe.',
}

const dash = '--'

function Stat({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="stat">
      <div className="stat-label">{label}</div>
      <div className="stat-value">
        {value}
        {unit && value !== dash && <span className="stat-unit"> {unit}</span>}
      </div>
    </div>
  )
}

function Module({ label, value, unit, wide }: { label: string; value: string; unit?: string; wide?: boolean }) {
  return (
    <div className={wide ? 'module wide' : 'module'}>
      <div className="module-label">{label}</div>
      <div className="module-value">
        {value}
        {unit && value !== dash && <span className="module-unit">{unit}</span>}
      </div>
    </div>
  )
}

export default function HomePage() {
  const { settings } = useSettings()
  const alert = useAlertView()
  const history = useSpeedHistory()
  const live = useLiveState()
  const theme = getTheme(settings.theme)
  const su = settings.speedUnit
  const du = settings.distanceUnit
  const max = GAUGE_RANGES[su][settings.gaugeRange]

  const conv = (ms: number | null) => (ms == null ? null : msToSpeed(ms, su))
  const speed = conv(live.speedMs)
  const fmtSpeed = (v: number | null) => (v == null ? dash : String(Math.round(v)))

  const statusOk = live.status === 'active'
  const limit = alert.enabled ? kmhToSpeed(settings.limitsKmh[settings.limitMode], su) : null
  const peak = conv(live.maxSpeedMs)
  const trace = history.map((p) => msToSpeed(p.speedMs, su))

  return (
    <section className="page home">
      <StatusStrip />
      <div className="dash">
        <div className={alert.over ? 'dash-gauge over' : 'dash-gauge'}>
          <Gauge value={speed} max={max} digital={fmtSpeed(speed)} unitLabel={speedUnitLabel(su)} style={theme.gaugeStyle}
            limit={limit} peak={peak} />
          <div className="badges">
            {!statusOk && <span className="badge warn">{GPS_STATUS_TEXT[live.status]}</span>}
            <span className="badge">{SOURCE_TEXT[live.source]}</span>
            {alert.over && <span className="badge warn">OVER LIMIT</span>}
          </div>
          {(limit != null || (peak != null && peak > 0)) && (
            <div className="legend">
              {limit != null && <span><i className="lg-limit" />Limit {Math.round(limit)}</span>}
              {peak != null && peak > 0 && <span><i className="lg-peak" />Max {Math.round(peak)}</span>}
            </div>
          )}
          <SpeedTrace values={trace} limit={limit} unit={speedUnitLabel(su)} windowLabel="Pichle 90 second" />
        </div>

        <div className="dash-info">
          <div className="card">
            <h2 className="card-title">GPS</h2>
            {STATUS_HELP[live.status] && <p className="help">{STATUS_HELP[live.status]}</p>}
            <div className="btn-row">
              {live.status === 'idle' || live.status === 'permission-denied' || live.status === 'services-disabled' ? (
                <button className="btn primary" onClick={() => void startGps()}>Start GPS</button>
              ) : live.status === 'requesting-permission' ? (
                <button className="btn" disabled>Permission maang rahe hain…</button>
              ) : (
                <button className="btn" onClick={() => void stopGps()}>Stop GPS</button>
              )}
              <button className="btn" onClick={resetSession}>Reset stats</button>
            </div>
          </div>

          <div className="modules">
            <Module wide label="Distance" value={live.distanceM == null ? dash : metresToDistance(live.distanceM, du).toFixed(2)} unit={distanceUnitLabel(du)} />
            <Module label="Max" value={fmtSpeed(conv(live.maxSpeedMs))} unit={speedUnitLabel(su)} />
            <Module label="Average" value={fmtSpeed(conv(live.avgSpeedMs))} unit={speedUnitLabel(su)} />
            <Module label="Moving" value={live.movingMs == null ? dash : formatDuration(live.movingMs)} />
            <Module label="Stopped" value={live.stoppedMs == null ? dash : formatDuration(live.stoppedMs)} />
          </div>

          <TripCard />
          {alert.enabled && (
            <div className="card">
              <h2 className="card-title">Speed alert</h2>
              <div className="stats">
                <div className="stat">
                  <div className="stat-label">Limit</div>
                  <div className="stat-value">{Math.round(kmhToSpeed(settings.limitsKmh[settings.limitMode], su))}<span className="stat-unit"> {speedUnitLabel(su)}</span></div>
                </div>
                <div className="stat">
                  <div className="stat-label">Over-speed abhi</div>
                  <div className={alert.over ? 'stat-value danger' : 'stat-value'}>{formatDuration(alert.episodeMs)}</div>
                </div>
                <div className="stat">
                  <div className="stat-label">Over-speed total</div>
                  <div className="stat-value">{formatDuration(alert.totalMs)}</div>
                </div>
              </div>
            </div>
          )}

          <div className="card">
            <h2 className="card-title">Speed in all units</h2>
            <div className="stats three">
              <Stat label="km/h" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'kmh'))} />
              <Stat label="mph" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'mph'))} />
              <Stat label="knots" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'knots'))} />
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">Location</h2>
            <div className="stats">
              <Stat label="GPS accuracy" value={live.accuracyM == null ? dash : Math.round(live.accuracyM).toString()} unit="m" />
              <Stat label="Altitude" value={live.altitudeM == null ? dash : Math.round(live.altitudeM).toString()} unit="m" />
              <Stat label="Heading"
                value={live.headingDeg == null ? dash : `${headingToCardinal(live.headingDeg)} ${Math.round(live.headingDeg)}°`} />
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
