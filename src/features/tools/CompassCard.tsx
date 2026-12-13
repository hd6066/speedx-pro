import { useEffect, useState } from 'react'
import { Card } from '../../ui/PageShell'
import { useLiveState } from '../../store/live'
import { startCompass, type CompassStatus } from '../../core/compass/sensor'
import { headingToCardinal } from '../../core/gps/format'

const TICKS = Array.from({ length: 36 }, (_, i) => i * 10)

function Rose({ heading }: { heading: number | null }) {
  const rot = heading == null ? 0 : -heading
  const label = (deg: number, text: string, red = false) => {
    const a = ((deg - 90) * Math.PI) / 180
    return (
      <text key={text} x={100 + 68 * Math.cos(a)} y={100 + 68 * Math.sin(a)} textAnchor="middle" dominantBaseline="central"
        className={red ? 'rose-n' : 'rose-l'} transform={`rotate(${deg} ${100 + 68 * Math.cos(a)} ${100 + 68 * Math.sin(a)})`}>{text}</text>
    )
  }
  return (
    <svg viewBox="0 0 200 200" className="rose" role="img" aria-label={heading == null ? 'Compass, no reading' : `Compass ${Math.round(heading)} degrees`}>
      <g className="rose-rot" style={{ transform: `rotate(${rot}deg)`, transformOrigin: '100px 100px' }}>
        <circle cx="100" cy="100" r="92" className="rose-ring" fill="none" />
        {TICKS.map((d) => {
          const a = ((d - 90) * Math.PI) / 180
          const r1 = d % 30 === 0 ? 80 : 86
          return <line key={d} x1={100 + r1 * Math.cos(a)} y1={100 + r1 * Math.sin(a)} x2={100 + 92 * Math.cos(a)} y2={100 + 92 * Math.sin(a)} className="rose-tick" />
        })}
        {label(0, 'N', true)}{label(90, 'E')}{label(180, 'S')}{label(270, 'W')}
      </g>
      <path d="M100 4 L108 22 L92 22 Z" className="rose-ptr" />
    </svg>
  )
}

export function CompassCard() {
  const live = useLiveState()
  const [sensor, setSensor] = useState<number | null>(null)
  const [status, setStatus] = useState<CompassStatus>('starting')

  // The sensor only runs while this screen is open (saves battery).
  useEffect(() => startCompass(setSensor, setStatus), [])

  const gps = live.headingDeg
  const heading = sensor ?? gps
  const text = heading == null ? '--' : `${headingToCardinal(heading)} ${Math.round(heading)}°`

  return (
    <Card title="Compass">
      <Rose heading={heading} />
      <div className="rose-text">{text}</div>
      <p className="help" style={{ textAlign: 'center', margin: '4px 0 0' }}>
        {sensor != null && 'Phone sensor se (magnetic north).'}
        {sensor == null && gps != null && 'GPS heading (sirf chalte waqt sahi).'}
        {heading == null && status === 'starting' && 'Compass sensor dhoondh rahe hain…'}
        {heading == null && status === 'unavailable' && 'Is device mein compass sensor nahi mila. GPS chalu karke chalne par heading dikhegi.'}
      </p>
      {sensor != null && gps != null && <p className="help" style={{ textAlign: 'center', margin: '4px 0 0' }}>GPS heading: {headingToCardinal(gps)} {Math.round(gps)}°</p>}
      <p className="help-small" style={{ maxWidth: 'none', textAlign: 'center', marginTop: 8 }}>
        Reading galat lage to phone ko hawa mein 8 ki shakal mein ghumayein aur magnet ya dhaatu se door rakhein.
      </p>
    </Card>
  )
}
