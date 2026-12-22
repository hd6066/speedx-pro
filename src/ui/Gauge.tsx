import { useEffect, useState } from 'react'
import type { GaugeStyle } from './themes'

const CX = 150, CY = 150, R = 122, START = 135, SWEEP = 270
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

const angleOf = (v: number, max: number) => START + SWEEP * Math.min(1, Math.max(0, v / max))

interface Props {
  value: number | null     // speed in the display unit; null = no data
  max: number
  digital: string          // text for the large number
  unitLabel: string
  style: GaugeStyle
  limit?: number | null    // speed limit, same unit as value (shown as a red mark on the dial)
  peak?: number | null     // highest speed this session (shown as a small marker)
}

/** The instrument cluster dial. The needle sweeps to the end and back once when it first appears. */
export function Gauge({ value, max, digital, unitLabel, style, limit = null, peak = null }: Props) {
  const [boot, setBoot] = useState(() => !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    if (!boot) return
    const id = setTimeout(() => setBoot(false), 650)
    return () => clearTimeout(id)
  }, [boot])

  const shown = boot ? max : value ?? 0
  const pct = Math.min(1, Math.max(0, shown / max))
  const angle = START + SWEEP * pct

  const step = niceStep(max)
  const majors: number[] = []
  for (let v = 0; v <= max; v += step) majors.push(v)
  const minorStep = step / 5
  const minors: number[] = []
  for (let v = 0; v <= max + 1e-9; v += minorStep) if (Math.abs(v / step - Math.round(v / step)) > 1e-6) minors.push(v)

  const SEGS = 36
  const lit = Math.round(pct * SEGS)

  const showLimit = limit != null && limit > 0 && limit <= max
  const showPeak = peak != null && peak > 0 && peak <= max

  return (
    <div className={`gauge gauge-${style}`}>
      <svg viewBox="0 0 300 300" role="img" aria-label={value == null ? 'Speedometer, no data' : `Speedometer ${digital} ${unitLabel}`}>
        <circle cx={CX} cy={CY} r="143" className="g-bezel-outer" fill="none" />
        <circle cx={CX} cy={CY} r="137" className="g-face" />
        <circle cx={CX} cy={CY} r="132" className="g-bezel-inner" fill="none" />

        {style === 'arc' && (
          <>
            <path d={arcPath(START, START + SWEEP, R)} className="g-track" strokeWidth="10" fill="none" strokeLinecap="round" />
            <path d={arcPath(START, START + SWEEP, R)} className="g-fill" strokeWidth="10" fill="none" strokeLinecap="round"
              pathLength={100} strokeDasharray={`${f(pct * 100)} 100`} />
          </>
        )}

        {style === 'segment' &&
          Array.from({ length: SEGS }, (_, i) => {
            const a = START + (SWEEP * (i + 0.5)) / SEGS
            const [x0, y0] = pt(a, R - 14)
            const [x1, y1] = pt(a, R + 4)
            const hot = i >= SEGS * 0.8
            return (
              <line key={i} x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} strokeWidth="5" strokeLinecap="butt"
                className={i < lit ? (hot ? 'g-seg-hot' : 'g-seg-on') : 'g-seg-off'} />
            )
          })}

        {style === 'needle' && <path d={arcPath(START, START + SWEEP, R)} className="g-track" strokeWidth="2" fill="none" />}

        {minors.map((v) => {
          const [x0, y0] = pt(angleOf(v, max), 103)
          const [x1, y1] = pt(angleOf(v, max), 108)
          return <line key={`m${v}`} x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} className="g-tick-minor" strokeWidth="1" />
        })}
        {majors.map((v) => {
          const a = angleOf(v, max)
          const [x0, y0] = pt(a, 95)
          const [x1, y1] = pt(a, 108)
          const [tx, ty] = pt(a, 78)
          return (
            <g key={v}>
              <line x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} className="g-tick" strokeWidth="2" />
              <text x={f(tx)} y={f(ty)} className="g-label" textAnchor="middle" dominantBaseline="central">{v}</text>
            </g>
          )
        })}

        {showLimit && (() => {
          const a = angleOf(limit!, max)
          const [x0, y0] = pt(a, 92)
          const [x1, y1] = pt(a, R + 8)
          return <line x1={f(x0)} y1={f(y0)} x2={f(x1)} y2={f(y1)} className="g-limit" strokeWidth="3.5" strokeLinecap="round" />
        })()}
        {showPeak && (() => {
          const a = angleOf(peak!, max)
          const [tx, ty] = pt(a, 88)
          const [lx, ly] = pt(a - 2.6, 97)
          const [rx, ry] = pt(a + 2.6, 97)
          return <path d={`M${f(tx)} ${f(ty)} L${f(lx)} ${f(ly)} L${f(rx)} ${f(ry)} Z`} className="g-peak" />
        })()}

        {style === 'needle' && (
          <g className="g-needle" style={{ transform: `rotate(${f(angle)}deg)`, transformOrigin: `${CX}px ${CY}px` }}>
            <path d={`M${CX - 20} ${CY - 3} L${CX + 100} ${CY - 0.9} L${CX + 100} ${CY + 0.9} L${CX - 20} ${CY + 3} Z`} className="g-needle-line" />
            <circle cx={CX} cy={CY} r="11" className="g-hub" />
            <circle cx={CX} cy={CY} r="4" className="g-hub-dot" />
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
