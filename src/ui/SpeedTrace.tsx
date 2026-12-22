import { niceMax } from './charts'

const W = 320, H = 84, PADT = 8, PADB = 6, PADX = 6

interface Props {
  values: number[]          // speeds in the display unit, oldest first
  limit?: number | null
  unit: string
  windowLabel: string
}

/** The last minute and a half of speed as a small line, with the speed limit as a dashed line. */
export function SpeedTrace({ values, limit = null, unit, windowLabel }: Props) {
  if (values.length < 2) {
    return <div className="trace-empty">Speed trace GPS chalu hone par yahan banta hai.</div>
  }
  const top = niceMax(Math.max(10, ...values, limit ?? 0))
  const n = values.length
  const x = (i: number) => PADX + ((W - 2 * PADX) * i) / (n - 1)
  const y = (v: number) => PADT + (H - PADT - PADB) * (1 - v / top)
  const line = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')
  const area = `${line}L${x(n - 1).toFixed(1)} ${H - PADB}L${x(0).toFixed(1)} ${H - PADB}Z`
  const now = values[n - 1]
  return (
    <div className="trace">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Speed trace, ${windowLabel}`}>
        <line x1="0" x2={W} y1={H - PADB} y2={H - PADB} className="tr-base" />
        {limit != null && limit > 0 && limit <= top && <line x1="0" x2={W} y1={y(limit)} y2={y(limit)} className="tr-limit" />}
        <path d={area} className="tr-area" />
        <path d={line} className="tr-line" fill="none" />
        <circle cx={x(n - 1)} cy={y(now)} r="3.5" className="tr-dot" />
      </svg>
      <div className="trace-cap"><span>{windowLabel}</span><span>max {Math.round(top)} {unit}</span></div>
    </div>
  )
}
