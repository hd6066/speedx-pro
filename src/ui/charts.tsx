const W = 320, H = 190
const M = { l: 40, r: 10, t: 12, b: 28 }
const PW = W - M.l - M.r
const PH = H - M.t - M.b

/** Rounds a maximum up to a "nice" number (1, 2, 5 x 10^k) so axis labels are readable. */
export function niceMax(v: number): number {
  if (!(v > 0)) return 1
  const exp = Math.pow(10, Math.floor(Math.log10(v)))
  const f = v / exp
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * exp
}

const fmtTick = (v: number) => (v >= 100 ? String(Math.round(v)) : v >= 10 ? v.toFixed(0) : String(Math.round(v * 10) / 10))

function Axes({ max, unit, labels }: { max: number; unit: string; labels: { x: number; text: string }[] }) {
  return (
    <>
      {[0, 0.5, 1].map((f) => {
        const y = M.t + PH - PH * f
        return (
          <g key={f}>
            <line x1={M.l} x2={W - M.r} y1={y} y2={y} className="ch-grid" />
            <text x={M.l - 5} y={y} className="ch-text" textAnchor="end" dominantBaseline="central">{fmtTick(max * f)}</text>
          </g>
        )
      })}
      <text x={4} y={8} className="ch-unit">{unit}</text>
      {labels.map((l) => (
        <text key={l.x} x={l.x} y={H - 8} className="ch-text" textAnchor="middle">{l.text}</text>
      ))}
    </>
  )
}

/** Show at most ~6 x labels so they never overlap. */
function pickLabels(labels: string[], xs: number[]) {
  const step = Math.max(1, Math.ceil(labels.length / 6))
  return labels.flatMap((text, i) => (i % step === 0 || i === labels.length - 1 ? [{ x: xs[i], text }] : []))
}

interface SeriesProps {
  values: (number | null)[]
  labels: string[]
  unit: string
  emptyText: string
}

export function BarChart({ values, labels, unit, emptyText }: SeriesProps) {
  const real = values.map((v) => v ?? 0)
  if (!real.some((v) => v > 0)) return <div className="chart-empty">{emptyText}</div>
  const max = niceMax(Math.max(...real))
  const slot = PW / real.length
  const bw = Math.min(26, slot * 0.7)
  const xs = real.map((_, i) => M.l + slot * i + slot / 2)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`${unit} bar chart`}>
      <Axes max={max} unit={unit} labels={pickLabels(labels, xs)} />
      {real.map((v, i) => {
        const h = (v / max) * PH
        return <rect key={i} x={xs[i] - bw / 2} y={M.t + PH - h} width={bw} height={Math.max(v > 0 ? 1.5 : 0, h)} rx={3} className="ch-bar" />
      })}
    </svg>
  )
}

export function LineChart({ values, labels, unit, emptyText }: SeriesProps) {
  const present = values.filter((v): v is number => v != null)
  if (present.length === 0 || !present.some((v) => v > 0)) return <div className="chart-empty">{emptyText}</div>
  const max = niceMax(Math.max(...present))
  const n = values.length
  const xs = values.map((_, i) => (n === 1 ? M.l + PW / 2 : M.l + (PW * i) / (n - 1)))
  const y = (v: number) => M.t + PH - (v / max) * PH
  // Break the line where there is no data
  const segments: string[] = []
  let cur = ''
  values.forEach((v, i) => {
    if (v == null) {
      if (cur) segments.push(cur)
      cur = ''
    } else {
      cur += `${cur ? 'L' : 'M'}${xs[i].toFixed(1)} ${y(v).toFixed(1)}`
    }
  })
  if (cur) segments.push(cur)
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`${unit} line chart`}>
      <Axes max={max} unit={unit} labels={pickLabels(labels, xs)} />
      {segments.map((d, i) => <path key={i} d={d} className="ch-line" fill="none" />)}
      {values.map((v, i) => (v == null ? null : <circle key={i} cx={xs[i]} cy={y(v)} r={n > 30 ? 0 : 2.5} className="ch-dot" />))}
    </svg>
  )
}

interface Pt { lat: number; lng: number }

/** Draws a route as a line (works offline, no map tiles). */
export function RouteMap({ points, emptyText = 'Route record nahi hua (GPS points bahut kam hain).' }: { points: Pt[]; emptyText?: string }) {
  if (points.length < 2) return <div className="chart-empty">{emptyText}</div>
  const lat0 = points.reduce((s, p) => s + p.lat, 0) / points.length
  const k = Math.cos((lat0 * Math.PI) / 180)
  const xy = points.map((p) => ({ x: p.lng * k, y: -p.lat }))
  const minX = Math.min(...xy.map((p) => p.x)), maxX = Math.max(...xy.map((p) => p.x))
  const minY = Math.min(...xy.map((p) => p.y)), maxY = Math.max(...xy.map((p) => p.y))
  const pad = 16
  const bw = W - pad * 2, bh = H - pad * 2
  const scale = Math.min(bw / Math.max(maxX - minX, 1e-9), bh / Math.max(maxY - minY, 1e-9))
  const ox = pad + (bw - (maxX - minX) * scale) / 2
  const oy = pad + (bh - (maxY - minY) * scale) / 2
  const sx = (p: { x: number; y: number }) => ox + (p.x - minX) * scale
  const sy = (p: { x: number; y: number }) => oy + (p.y - minY) * scale
  const d = xy.map((p, i) => `${i ? 'L' : 'M'}${sx(p).toFixed(1)} ${sy(p).toFixed(1)}`).join('')
  const a = xy[0], b = xy[xy.length - 1]
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label="Trip route">
      <path d={d} className="ch-route" fill="none" />
      <circle cx={sx(a)} cy={sy(a)} r={5} className="ch-start" />
      <circle cx={sx(b)} cy={sy(b)} r={5} className="ch-end" />
    </svg>
  )
}
