import { PageShell, Card, Segmented } from '../../ui/PageShell'
import { useSettings, PROFILE_LABEL, type GaugeRange } from '../../store/settings'
import { THEMES } from '../../ui/themes'
import { AlertsCard } from './AlertsCard'
import { UpdateCard } from './UpdateCard'
import { DataCard } from './DataCard'
import { HudCard } from './HudCard'

export default function SettingsPage() {
  const { settings, update } = useSettings()
  return (
    <PageShell title="Settings" subtitle="Preferences save hote hain, offline bhi">
      <Card title="Vehicle">
        <Segmented label="Profile" value={settings.profile} onChange={(v) => update({ profile: v })}
          options={[{ value: 'car', label: 'Car' }, { value: 'bike', label: 'Bike' }]} />
        <p className="help" style={{ margin: '6px 0 0' }}>
          Theme, speedometer range, speed aur distance unit {PROFILE_LABEL[settings.profile]} profile ke liye alag save hote hain. Temperature dono ke liye same hai.
        </p>
      </Card>
      <Card title={`Theme (${PROFILE_LABEL[settings.profile]})`}>
        <div className="theme-grid" role="radiogroup" aria-label="Theme">
          {THEMES.map((t) => (
            <button key={t.id} role="radio" aria-checked={t.id === settings.theme}
              className={t.id === settings.theme ? 'theme-btn active' : 'theme-btn'}
              onClick={() => update({ theme: t.id })}>
              <span className="theme-dot" style={{ background: t.swatch }} />
              {t.name}
            </button>
          ))}
        </div>
        <Segmented<GaugeRange> label="Speedometer range" value={settings.gaugeRange}
          onChange={(v) => update({ gaugeRange: v })}
          options={[{ value: 'S', label: 'S' }, { value: 'M', label: 'M' }, { value: 'L', label: 'L' }, { value: 'XL', label: 'XL' }]} />
      </Card>
      <AlertsCard />
      <HudCard />
      <Card title="Trip">
        <Segmented<'on' | 'off'> label="Auto-pause" value={settings.autoPause ? 'on' : 'off'}
          onChange={(v) => update({ autoPause: v === 'on' })}
          options={[{ value: 'on', label: 'On' }, { value: 'off', label: 'Off' }]} />
        <p className="help" style={{ margin: '6px 0 0' }}>
          On hone par gaadi 10 second ruke to trip khud pause hoti hai, aur chalte hi resume. Rukne ka time trip mein nahi judta.
        </p>
      </Card>
      <Card title={`Units (${PROFILE_LABEL[settings.profile]})`}>
        <Segmented label="Speed" value={settings.speedUnit} onChange={(v) => update({ speedUnit: v })}
          options={[{ value: 'kmh', label: 'km/h' }, { value: 'mph', label: 'mph' }, { value: 'knots', label: 'knots' }]} />
        <Segmented label="Distance" value={settings.distanceUnit} onChange={(v) => update({ distanceUnit: v })}
          options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }, { value: 'nm', label: 'nm' }]} />
        <Segmented label="Temperature (dono profile)" value={settings.tempUnit} onChange={(v) => update({ tempUnit: v })}
          options={[{ value: 'c', label: '°C' }, { value: 'f', label: '°F' }]} />
      </Card>
      <DataCard />
      <UpdateCard />
    </PageShell>
  )
}
