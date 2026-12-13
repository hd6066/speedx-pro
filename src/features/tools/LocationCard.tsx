import { useState } from 'react'
import { Card } from '../../ui/PageShell'
import { Stat } from './Stat'
import { useLiveState, startGps } from '../../store/live'
import { coordText, formatLat, formatLng, GPS_STATUS_TEXT } from '../../core/gps/format'
import { copyText, shareText } from '../../core/export/share'

export function LocationCard() {
  const live = useLiveState()
  const [msg, setMsg] = useState<string | null>(null)
  const has = live.latitude != null && live.longitude != null
  const canStart = live.status === 'idle' || live.status === 'permission-denied' || live.status === 'services-disabled'

  const text = has
    ? `SpeedX Pro location: ${coordText(live.latitude!, live.longitude!)}${live.accuracyM != null ? ` (accuracy +/-${Math.round(live.accuracyM)} m)` : ''}\nhttps://maps.google.com/?q=${live.latitude!.toFixed(6)},${live.longitude!.toFixed(6)}`
    : ''

  const copy = async () => setMsg((await copyText(coordText(live.latitude!, live.longitude!))) ? 'Coordinates copy ho gaye.' : 'Copy nahi ho paya.')
  const share = async () => {
    const r = await shareText('SpeedX Pro location', text)
    setMsg(r === 'copied' ? 'Share nahi ho saka, text copy ho gaya.' : r === 'failed' ? 'Share nahi ho paya.' : null)
  }

  return (
    <Card title="Location">
      <div className="stats">
        <Stat label="Latitude" value={has ? formatLat(live.latitude!) : '--'} />
        <Stat label="Longitude" value={has ? formatLng(live.longitude!) : '--'} />
        <Stat label="Accuracy" value={live.accuracyM == null ? '--' : `±${Math.round(live.accuracyM)} m`} />
      </div>
      {!has && (
        <p className="help" style={{ marginTop: 10 }}>
          {GPS_STATUS_TEXT[live.status] ?? ''}. Location dikhane ke liye GPS chalu hona chahiye.
        </p>
      )}
      {msg && <p className="help" style={{ marginTop: 10 }}>{msg}</p>}
      <div className="btn-row" style={{ marginTop: 12 }}>
        {canStart && <button className="btn primary" onClick={() => void startGps()}>Start GPS</button>}
        <button className="btn" disabled={!has} onClick={() => void copy()}>Copy</button>
        <button className="btn" disabled={!has} onClick={() => void share()}>Share</button>
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 8 }}>
        Location sirf tab bahar jaati hai jab aap Share dabakar khud koi app chunte hain.
      </p>
    </Card>
  )
}
