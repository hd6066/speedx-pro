const CX = 150
const CY = 150
const R = 120
const START = -135
const SWEEP = 270

function pt(angleDeg: number, r: number): [number, number] {
  const a = (angleDeg * Math.PI) / 180
  return [CX + r * Math.sin(a), CY - r * Math.cos(a)]
}

const ARC = (() => {
  const [x1, y1] = pt(START, R)
  const [x2, y2] = pt(START + SWEEP, R)
  return `M ${x1.toFixed(2)} ${y1.toFixed(2)} A ${R} ${R} 0 1 1 ${x2.toFixed(2)} ${y2.toFixed(2)}`
})()

function majorStep(max: number): number {
  if (max <= 120) return 20
  if (max <= 180) return 30
  if (max <= 240) return 40
  return 50
}

interface Props {
  value: number | null     // in display unit
  max: number              // gauge range in display unit
  maxMark?: number | null  // max speed marker, display unit
  display: string          // digital readout text
  unitLabel: string
  badge: string
  active: boolean
}

export function SpeedGauge({ value, max, maxMark, display, unitLabel, badge, active }: Props) {
  const frac = value === null ? 0 : Math.min(Math.max(value / max, 0), 1)
  const needleAngle = START + frac * SWEEP
  const step = majorStep(max)
  const minor = step / 2

  const ticks: { x1: number; y1: number; x2: number; y2: number; major: boolean }[] = []
  const labels: { x: number; y: number; text: string }[] = []
  for (let v = 0; v <= max + 0.001; v += minor) {
    const major = Math.abs(v % step) < 0.001
    const a = START + (v / max) * SWEEP
    const [x1, y1] = pt(a, major ? 102 : 107)
    const [x2, y2] = pt(a, 112)
    ticks.push({ x1, y1, x2, y2, major })
    if (major) {
      const [lx, ly] = pt(a, 88)
      labels.push({ x: lx, y: ly, text: String(Math.round(v)) })
    }
  }

  let markerAngle: number | null = null
  if (maxMark !== null && maxMark !== undefined && maxMark > 0) {
    markerAngle = START + Math.min(maxMark / max, 1) * SWEEP
  }

  return (
    <svg className="gauge" viewBox="0 0 300 300" role="img"
      aria-label={`Speed ${display} ${unitLabel}, ${badge}`}>
      <path d={ARC} pathLength={100} fill="none" strokeWidth={8} style={{ stroke: 'var(--gauge-track)' }} />
      <path d={ARC} pathLength={100} fill="none" strokeWidth={8}
        strokeDasharray="0 85 15 0" style={{ stroke: 'var(--danger)', opacity: 0.7 }} />
      {frac > 0 && (
        <path d={ARC} pathLength={100} fill="none" strokeWidth={8}
          strokeDasharray={`${frac * 100} 100`}
          style={{ stroke: 'var(--accent)', transition: 'stroke-dasharray 0.45s cubic-bezier(.2,.8,.2,1)' }} />
      )}

      {ticks.map((t, i) => (
        <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
          strokeWidth={t.major ? 2 : 1} style={{ stroke: 'var(--gauge-tick)' }} />
      ))}
      {labels.map((l) => (
        <text key={l.text} x={l.x} y={l.y} textAnchor="middle" dominantBaseline="central"
          fontSize={11} style={{ fill: 'var(--muted)' }}>{l.text}</text>
      ))}

      {markerAngle !== null && (
        <g style={{ transform: `rotate(${markerAngle}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
          <polygon points="146,28 154,28 150,40" style={{ fill: 'var(--danger)' }} />
        </g>
      )}

      <g style={{
        transform: `rotate(${needleAngle}deg)`,
        transformOrigin: `${CX}px ${CY}px`,
        transition: 'transform 0.45s cubic-bezier(.2,.8,.2,1)',
      }}>
        <polygon points="147,88 153,88 150,36" style={{ fill: 'var(--accent)', opacity: active ? 1 : 0.35 }} />
      </g>

      <text x={CX} y={170} textAnchor="middle" fontSize={56} fontWeight={700}
        style={{ fill: 'var(--text)', fontVariantNumeric: 'tabular-nums' }}>{display}</text>
      <text x={CX} y={193} textAnchor="middle" fontSize={14} style={{ fill: 'var(--muted)' }}>{unitLabel}</text>
      <text x={CX} y={252} textAnchor="middle" fontSize={11} letterSpacing={2}
        style={{ fill: active ? 'var(--accent)' : 'var(--muted)' }}>{badge}</text>
    </svg>
  )
}
