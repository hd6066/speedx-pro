import { PageShell, Card, Segmented } from '../../ui/PageShell'
import { useSettings, type GaugeRange } from '../../store/settings'
import { THEMES } from '../../ui/themes'

export default function SettingsPage() {
  const { settings, update } = useSettings()
  return (
    <PageShell title="Settings" subtitle="Preferences save hote hain, offline bhi">
      <Card title="Theme">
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
      <Card title="Vehicle">
        <Segmented label="Profile" value={settings.profile} onChange={(v) => update({ profile: v })}
          options={[{ value: 'car', label: 'Car' }, { value: 'bike', label: 'Bike' }]} />
      </Card>
      <Card title="Units">
        <Segmented label="Speed" value={settings.speedUnit} onChange={(v) => update({ speedUnit: v })}
          options={[{ value: 'kmh', label: 'km/h' }, { value: 'mph', label: 'mph' }, { value: 'knots', label: 'knots' }]} />
        <Segmented label="Distance" value={settings.distanceUnit} onChange={(v) => update({ distanceUnit: v })}
          options={[{ value: 'km', label: 'km' }, { value: 'mi', label: 'mi' }, { value: 'nm', label: 'nm' }]} />
        <Segmented label="Temperature" value={settings.tempUnit} onChange={(v) => update({ tempUnit: v })}
          options={[{ value: 'c', label: '°C' }, { value: 'f', label: '°F' }]} />
      </Card>
    </PageShell>
  )
}
