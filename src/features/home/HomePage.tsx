import { PageShell, Segmented } from '../../ui/PageShell'
import { Gauge } from '../../ui/Gauge'
import { TripCard } from '../trips/TripCard'
import { useSettings, GAUGE_RANGES } from '../../store/settings'
import { useLiveState, startGps, stopGps, resetSession } from '../../store/live'
import { useAlertView } from '../../store/alerts'
import { getTheme } from '../../ui/themes'
import { msToSpeed, speedUnitLabel, metresToDistance, distanceUnitLabel, kmhToSpeed } from '../../core/units/units'
import { formatDuration, headingToCardinal } from '../../core/gps/format'
import type { GpsStatus, SpeedSource } from '../../core/gps/types'

const STATUS_TEXT: Record<GpsStatus, string> = {
  idle: 'GPS off',
  'requesting-permission': 'Permission maang rahe hain',
  'permission-denied': 'Location permission denied',
  'services-disabled': 'Location services band hain',
  searching: 'GPS signal dhoondh rahe hain',
  active: 'GPS active',
  'signal-lost': 'GPS signal lost',
  'low-accuracy': 'GPS accuracy kam hai',
}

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

export default function HomePage() {
  const { settings, update } = useSettings()
  const alert = useAlertView()
  const live = useLiveState()
  const theme = getTheme(settings.theme)
  const su = settings.speedUnit
  const du = settings.distanceUnit
  const max = GAUGE_RANGES[su][settings.gaugeRange]

  const conv = (ms: number | null) => (ms == null ? null : msToSpeed(ms, su))
  const speed = conv(live.speedMs)
  const fmtSpeed = (v: number | null) => (v == null ? dash : String(Math.round(v)))

  const statusOk = live.status === 'active'

  return (
    <PageShell title="Home" subtitle={settings.profile === 'bike' ? 'Bike mode' : 'Car mode'}>
      <Segmented label="Vehicle" value={settings.profile} onChange={(v) => update({ profile: v })}
        options={[{ value: 'car', label: 'Car' }, { value: 'bike', label: 'Bike' }]} />
      <div className="dash">
        <div className={alert.over ? 'dash-gauge over' : 'dash-gauge'}>
          <Gauge value={speed} max={max} digital={fmtSpeed(speed)} unitLabel={speedUnitLabel(su)} style={theme.gaugeStyle} />
          <div className="badges">
            <span className={statusOk ? 'badge ok' : 'badge warn'}>{STATUS_TEXT[live.status]}</span>
            <span className="badge">{SOURCE_TEXT[live.source]}</span>
            {alert.over && <span className="badge warn">OVER LIMIT</span>}
          </div>
        </div>

        <div className="dash-info">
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

          <div className="card">
            <h2 className="card-title">Speed in all units</h2>
            <div className="stats three">
              <Stat label="km/h" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'kmh'))} />
              <Stat label="mph" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'mph'))} />
              <Stat label="knots" value={fmtSpeed(live.speedMs == null ? null : msToSpeed(live.speedMs, 'knots'))} />
            </div>
          </div>

          <div className="card">
            <h2 className="card-title">Drive stats</h2>
            <div className="stats">
              <Stat label="Max" value={fmtSpeed(conv(live.maxSpeedMs))} unit={speedUnitLabel(su)} />
              <Stat label="Average" value={fmtSpeed(conv(live.avgSpeedMs))} unit={speedUnitLabel(su)} />
              <Stat label="Distance"
                value={live.distanceM == null ? dash : metresToDistance(live.distanceM, du).toFixed(2)} unit={distanceUnitLabel(du)} />
              <Stat label="Moving" value={live.movingMs == null ? dash : formatDuration(live.movingMs)} />
              <Stat label="Stopped" value={live.stoppedMs == null ? dash : formatDuration(live.stoppedMs)} />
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
    </PageShell>
  )
}
