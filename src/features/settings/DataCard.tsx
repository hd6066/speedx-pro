import { useCallback, useEffect, useRef, useState } from 'react'
import { Card } from '../../ui/PageShell'
import { useSettings } from '../../store/settings'
import { useSavedTrips } from '../../store/trips'
import { useTripView } from '../../store/trip'
import { parseBackup, BACKUP_LIMITS, type BackupError, type ParsedBackup } from '../../core/backup/format'
import {
  exportBackup, restoreBackup, deleteAllTrips, resetEverything, getLastBackupAt, getStorageInfo, requestPersistence,
  themeIds, type RestoreMode, type StorageInfo,
} from '../../core/backup/service'
import { getInstalledVersion } from '../../core/update/platform'
import { fmtDate } from '../../core/export/fmt'

const ERROR_TEXT: Record<BackupError, string> = {
  'not-json': 'Ye file padhi nahi ja saki. Ye SpeedX Pro ka backup (.json) nahi lagta.',
  'not-backup': 'Ye SpeedX Pro ka backup nahi hai.',
  'too-new': 'Ye backup naye app version ka hai. Pehle app update karein (neeche App update).',
  'too-big': 'File bahut badi hai, restore nahi ho sakti.',
}

type Confirm = 'replace' | 'trips' | 'reset' | null

const mb = (b: number) => (b / (1024 * 1024)).toFixed(b < 10 * 1024 * 1024 ? 1 : 0)

function daysAgo(ms: number): string {
  const d = Math.floor((Date.now() - ms) / 86_400_000)
  return d <= 0 ? 'aaj' : `${d} din pehle`
}

export function DataCard() {
  const { reload } = useSettings()
  const { trips } = useSavedTrips()
  const tripState = useTripView().snap.state
  const tripBusy = tripState !== 'idle'
  const fileRef = useRef<HTMLInputElement>(null)

  const [lastBackup, setLastBackup] = useState<number | null>(null)
  const [storage, setStorage] = useState<StorageInfo | null>(null)
  const [pending, setPending] = useState<{ name: string; backup: ParsedBackup } | null>(null)
  const [confirm, setConfirm] = useState<Confirm>(null)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ text: string; error: boolean } | null>(null)

  const refresh = useCallback(async () => {
    try {
      setLastBackup(await getLastBackupAt())
    } catch (e) {
      console.error(e)
    }
    setStorage(await getStorageInfo())
  }, [])
  useEffect(() => { void refresh() }, [refresh, trips?.length])

  const say = (text: string, error = false) => setMsg({ text, error })

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setMsg(null)
    try {
      await fn()
    } catch (e) {
      console.error('Data action failed', e)
      say('Ye kaam nahi ho paya. Aapka purana data waisa hi hai. Dobara try karein.', true)
    } finally {
      setBusy(false)
      setConfirm(null)
      void refresh()
    }
  }

  const backup = () => run(async () => {
    const { version } = await getInstalledVersion()
    const r = await exportBackup(version)
    say(r.how === 'shared'
      ? `Backup file ban gayi (${r.trips} trips). Share sheet se Drive ya Files mein save karein. File apne paas rakhna aapki zimmedari hai.`
      : `Backup file download ho gayi (${r.trips} trips).`)
  })

  const onFile = async (file: File | undefined) => {
    if (!file) return
    setMsg(null)
    setPending(null)
    if (file.size > BACKUP_LIMITS.MAX_TEXT_CHARS) return say(ERROR_TEXT['too-big'], true)
    try {
      const result = parseBackup(await file.text(), themeIds)
      if (result.ok === false) return say(ERROR_TEXT[result.reason], true)
      setPending({ name: file.name, backup: result.backup })
    } catch (e) {
      console.error(e)
      say(ERROR_TEXT['not-json'], true)
    }
  }

  const restore = (mode: RestoreMode) => run(async () => {
    if (!pending) return
    const r = await restoreBackup(pending.backup, mode)
    if (r.settingsRestored) await reload()
    setPending(null)
    say(mode === 'replace'
      ? `Restore ho gaya: ${r.added} trips${r.settingsRestored ? ' aur settings' : ''}.`
      : `${r.added} nayi trips judi${r.duplicates ? `, ${r.duplicates} pehle se thi` : ''}.`)
  })

  const wipeTrips = () => run(async () => say(`${await deleteAllTrips()} trips delete ho gayi.`))
  const reset = () => run(async () => {
    await resetEverything()
    await reload()
    say('Poora app data hata diya gaya. App shuruaati halat mein hai.')
  })
  const persist = () => run(async () => {
    say((await requestPersistence()) ? 'Android ne data ko surakshit rakhna maan liya.' : 'Android ne abhi ye manzoor nahi kiya. Backup lete rahna behtar hai.', false)
  })

  const p = pending?.backup
  return (
    <Card title="Data aur backup">
      <div className="stats">
        <div className="stat"><div className="stat-label">Saved trips</div><div className="stat-value">{trips ? trips.length : '--'}</div></div>
        <div className="stat"><div className="stat-label">Pichla backup</div><div className="stat-value">{lastBackup ? daysAgo(lastBackup) : 'Nahi liya'}</div></div>
        <div className="stat">
          <div className="stat-label">Storage</div>
          <div className="stat-value">{storage?.usageBytes != null ? `${mb(storage.usageBytes)} MB` : '--'}</div>
        </div>
      </div>
      <p className="help-small" style={{ maxWidth: 'none', marginTop: 10 }}>
        Aapka saara data sirf is phone ke andar hai. App uninstall ya phone reset par wo chala jata hai, isliye kabhi-kabhi backup le lein.
      </p>

      {msg && <p className={msg.error ? 'help error' : 'help'} style={{ marginTop: 8 }} role="status">{msg.text}</p>}

      <div className="btn-row" style={{ marginTop: 10 }}>
        <button className="btn primary" disabled={busy} onClick={() => void backup()}>Backup banayein</button>
        <button className="btn" disabled={busy} onClick={() => fileRef.current?.click()}>Backup se restore</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden aria-label="Backup file chunein"
          onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = '' }} />
      </div>

      {p && pending && (
        <div className="update-box" style={{ marginTop: 12 }}>
          <div className="update-title">Restore ke liye taiyar: {pending.name}</div>
          <p className="help" style={{ margin: '0 0 8px' }}>
            {p.trips.length} trips
            {p.exportedAt ? `, backup ${fmtDate(Date.parse(p.exportedAt) || Date.now())} ka` : ''}
            {p.settings ? ', settings shamil' : ', settings nahi'}.
            {(p.skippedTrips > 0 || p.droppedPoints > 0) && ` Kharab data chhoda gaya: ${p.skippedTrips} trips, ${p.droppedPoints} GPS points.`}
          </p>
          {confirm === 'replace' ? (
            <>
              <p className="help error" style={{ margin: '0 0 8px' }}>Pakka? Abhi ki saari trips aur settings hat kar backup wali aa jayengi.</p>
              <div className="btn-row">
                <button className="btn danger" disabled={busy} onClick={() => void restore('replace')}>Haan, sab badlo</button>
                <button className="btn" onClick={() => setConfirm(null)}>Nahi</button>
              </div>
            </>
          ) : (
            <div className="btn-row">
              <button className="btn primary" disabled={busy} onClick={() => void restore('merge')}>Trips jodein</button>
              <button className="btn" disabled={busy || tripBusy} onClick={() => setConfirm('replace')}>Sab badlein</button>
              <button className="btn" onClick={() => { setPending(null); setConfirm(null) }}>Cancel</button>
            </div>
          )}
          <p className="help-small" style={{ maxWidth: 'none', marginTop: 8 }}>
            "Trips jodein" sirf nayi trips add karta hai, purana data nahi chhoota. Settings sirf "Sab badlein" mein wapas aati hain.
          </p>
        </div>
      )}

      <div className="btn-row" style={{ marginTop: 12 }}>
        {storage?.persisted === false && <button className="btn" disabled={busy} onClick={() => void persist()}>Data surakshit rakhein</button>}
      </div>
      {storage?.persisted === true && <p className="help-small" style={{ maxWidth: 'none' }}>Android ko bataya gaya hai ki ye data na hataye.</p>}

      <div className="danger-zone">
        <div className="card-title" style={{ color: 'var(--danger)' }}>Data hatayein</div>
        {tripBusy && <p className="help">Chal rahi ya bina save ki trip pehle Save/Discard karein, tabhi data hata sakte hain.</p>}
        {confirm === 'trips' ? (
          <div className="btn-row">
            <button className="btn danger" disabled={busy} onClick={() => void wipeTrips()}>Haan, saari trips delete</button>
            <button className="btn" onClick={() => setConfirm(null)}>Nahi</button>
          </div>
        ) : confirm === 'reset' ? (
          <>
            <p className="help error" style={{ margin: '0 0 8px' }}>Trips, settings aur backup ki yaad sab hat jayega. Ye wapas nahi aayega.</p>
            <div className="btn-row">
              <button className="btn danger" disabled={busy} onClick={() => void reset()}>Haan, sab hatao</button>
              <button className="btn" onClick={() => setConfirm(null)}>Nahi</button>
            </div>
          </>
        ) : (
          <div className="btn-row">
            <button className="btn" disabled={busy || tripBusy || !trips?.length} onClick={() => setConfirm('trips')}>Saari trips delete</button>
            <button className="btn" disabled={busy || tripBusy} onClick={() => setConfirm('reset')}>Poora app data reset</button>
          </div>
        )}
      </div>
    </Card>
  )
}
