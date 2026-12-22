import { Card, Toggle } from '../../ui/PageShell'
import { useSettings } from '../../store/settings'
import { openHud } from '../../store/ui'
import { HUD_COLORS, HUD_DIMS, type HudColor, type HudDim } from '../../store/settingsModel'

const COLOR_NAME: Record<HudColor, string> = { theme: 'Theme', white: 'White', green: 'Green', amber: 'Amber', red: 'Red' }
const COLOR_DOT: Record<HudColor, string> = { theme: 'var(--accent)', white: '#fff', green: '#00ff66', amber: '#ffb000', red: '#ff3b30' }
const DIM_NAME: Record<HudDim, string> = { high: '100%', medium: '70%', low: '45%' }

export function HudCard() {
  const { settings, update } = useSettings()
  const hud = settings.hud
  return (
    <Card title="HUD mode">
      <p className="help" style={{ margin: '0 0 8px' }}>
        Phone ko dashboard par screen upar rakhkar windshield mein reflection se speed dekhne ke liye.
      </p>
      <Toggle label="Mirror (ulta)" checked={hud.mirror} onChange={(v) => update({ hud: { ...hud, mirror: v } })}
        help="Windshield mein seedha dikhne ke liye." />
      <Toggle label="Limit aur direction" checked={hud.extras} onChange={(v) => update({ hud: { ...hud, extras: v } })} />
      <div className="setting-label" style={{ marginTop: 6 }}>Color</div>
      <div className="chips" role="radiogroup" aria-label="HUD color">
        {HUD_COLORS.map((c) => (
          <button key={c} role="radio" aria-checked={hud.color === c} className={hud.color === c ? 'chip active' : 'chip'}
            onClick={() => update({ hud: { ...hud, color: c } })}>
            <span className="theme-dot" style={{ background: COLOR_DOT[c], display: 'inline-block', marginRight: 6, verticalAlign: -1 }} />
            {COLOR_NAME[c]}
          </button>
        ))}
      </div>
      <div className="setting-label">Brightness</div>
      <div className="chips" role="radiogroup" aria-label="HUD brightness">
        {HUD_DIMS.map((d) => (
          <button key={d} role="radio" aria-checked={hud.dim === d} className={hud.dim === d ? 'chip active' : 'chip'}
            onClick={() => update({ hud: { ...hud, dim: d } })}>{DIM_NAME[d]}</button>
        ))}
      </div>
      <p className="help-small" style={{ maxWidth: 'none' }}>
        Ye screen ke content ko dim karta hai (raat mein glare kam, AMOLED par battery bachat). Phone ki asli brightness aap khud badalte hain.
      </p>
      <div className="btn-row" style={{ marginTop: 8 }}>
        <button className="btn primary" onClick={openHud}>HUD kholein</button>
      </div>
    </Card>
  )
}
