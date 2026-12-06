import type { GaugeStyle } from './themes'

const CX = 150, CY = 150, R = 118, START = 135, SWEEP = 270
const f = (n: number) => n.toFixed(2)

function pt(angle: number, r: number): [number, number] {
  const t = (angle * Math.PI) / 180
  return [CX + r * Math.cos(t), CY + r * Math.sin(t)]
}

function arcPath(a0: number, a1: number, r: number): string {
  const [x0, y0] = pt(a0, r)
  const [x1, y1] = pt(a1, r)
  return `M${f(x0)} ${f(y0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`
}

function niceStep(max: number): number {
  for (const s of [5, 10, 20, 25, 30, 40, 50]) if (max / s <= 8) return s
  return 50
}

interface Props {
  value: number | null   // speed in display unit; null = no data
  max: number
  digital: string        // text for the large number
  unitLabel: string
  style: GaugeStyle
}

export function Gauge({ value, max, digital, unitLabel, style }: Props) {
  const pct = value == null ? 0 : Math.min(1, Math.max(0, value / max))
  const angle = START + SWEEP * pct
  const step = niceStep(max)
  const ticks: number[] = []
  for (let v = 0; v <= max; v += step) ticks.push(v)

  const SEGS = 36
  const lit = Math.round(pct * SEGS)

  return (
    <div className="gauge">
      <svg viewBox="0 0 300 300" role="img" aria-label={value == null ? 'Speedometer, no data' : `Speedometer ${digital} ${unitLabel}`}>
        {style === 'arc' && (
          <>
            <path d={arcPath(START, START + SWEEP, R)} className="g-track" strokeWidth="14" fill="none" strokeLinecap="round" />
            <path d={arcPath(START, START + SWEEP, R)} className="g-fill" strokeWidth="14" fill="none" strokeLinecap="round"
              pathLength={100} strokeDasharray={`${f(pct * 100)} 100`} />
          </>
        )}

        {style === 'segment' &&
          Array.from({ length: SEGS }, (_, i) => {
            const a = START + (SWEEP * (i + 0.5)) / SEGS
            const [x0, y0] = pt(a, R - 16)
            const [x1, y1] = pt(a, R)
            const on = i < lit
            const hot = i >= SEGS * 0.8
            return (
              <line key={i} x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} strokeWidth="5" strokeLinecap="butt"
                className={on ? (hot ? 'g-seg-hot' : 'g-seg-on') : 'g-seg-off'} />
            )
          })}

        {style === 'needle' && (
          <path d={arcPath(START, START + SWEEP, R)} className="g-track" strokeWidth="3" fill="none" />
        )}

        {ticks.map((v) => {
          const a = START + SWEEP * (v / max)
          const [x0, y0] = pt(a, R - 24)
          const [x1, y1] = pt(a, R - 14)
          const [tx, ty] = pt(a, R - 40)
          return (
            <g key={v}>
              <line x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} className="g-tick" strokeWidth="2" />
              <text x={f(tx)} y={f(ty)} className="g-label" textAnchor="middle" dominantBaseline="central">{v}</text>
            </g>
          )
        })}

        {style === 'needle' && (
          <g className="g-needle" style={{ transform: `rotate(${f(angle)}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
            <line x1={CX - 18} y1={CY} x2={CX + R - 22} y2={CY} className="g-needle-line" strokeWidth="4" strokeLinecap="round" />
            <circle cx={CX} cy={CY} r="9" className="g-hub" />
          </g>
        )}
      </svg>

      <div className="gauge-digital">
        <div className="gauge-number">{digital}</div>
        <div className="gauge-unit">{unitLabel}</div>
      </div>
    </div>
  )
}
